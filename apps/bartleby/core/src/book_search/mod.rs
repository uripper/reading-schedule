mod cache;
mod diagnostics;
mod display_author;
mod doc_text;
mod editions;
mod fetch;
mod models;
mod ranking;
mod requests;
mod scoring;
mod spelling_fallback;
mod title_author;
mod token_match;
mod transliteration;

use cache::{cache_search, cached_search};
use diagnostics::{query_too_short_response, SearchAccumulator, SearchRequest};
use fetch::fetch_all_docs;
use models::{to_search_item, ScoredDoc, SearchDoc};
use ranking::{has_confident_match, ranked_docs, SEARCH_OUTPUT_LIMIT};
use requests::{search_requests, spelling_fallback_requests};
use reqwest::Client;
use spelling_fallback::{matches_query_author, spelling_fallback_patterns};

pub use models::{SearchItem, SearchResponse};

const MIN_QUERY_LENGTH: usize = 2;

struct LookupContext<'a> {
    accumulator: SearchAccumulator,
    author_only: bool,
    client: Client,
    parsed_doc_count: usize,
    query: &'a str,
}

fn normalized_search_query(query: &str) -> String {
    let normalized = query.trim();
    if normalized.len() < MIN_QUERY_LENGTH {
        return String::new();
    }
    normalized.to_string()
}

fn search_items_from_ranked_docs(ranked_docs: Vec<ScoredDoc>) -> Vec<SearchItem> {
    ranked_docs
        .into_iter()
        .take(SEARCH_OUTPUT_LIMIT)
        .filter(|entry| {
            !entry
                .doc
                .title
                .as_deref()
                .unwrap_or_default()
                .trim()
                .is_empty()
        })
        .map(to_search_item)
        .collect()
}

async fn fetch_docs(
    context: &mut LookupContext<'_>,
    requests: Vec<SearchRequest>,
) -> Vec<SearchDoc> {
    for (request, result) in fetch_all_docs(&context.client, requests).await {
        context.accumulator.record(&request, result);
    }
    context.parsed_doc_count += context.accumulator.parsed_doc_count();
    context.accumulator.take_docs()
}

/// Stops once search results have a strong match; otherwise tries broader forms.
async fn adaptive_search_ranked(context: &mut LookupContext<'_>) -> Vec<ScoredDoc> {
    let mut docs = Vec::new();
    let mut requests = search_requests(context.query, context.author_only).into_iter();
    let mut ranked = Vec::new();
    while let Some(request) = next_search_request(&mut requests, &ranked, context.author_only) {
        docs.extend(fetch_docs(context, vec![request]).await);
        ranked = ranked_docs(docs.clone(), context.query, context.author_only);
    }
    ranked
}

fn next_search_request(
    requests: &mut impl Iterator<Item = SearchRequest>,
    ranked: &[ScoredDoc],
    author_only: bool,
) -> Option<SearchRequest> {
    if has_confident_match(ranked, author_only) {
        return None;
    }
    requests.next()
}

/// Retries with wildcard author spellings when the normal requests rank nothing.
async fn spelling_fallback_ranked(context: &mut LookupContext<'_>) -> Vec<ScoredDoc> {
    let patterns = spelling_fallback_patterns(context.query);
    if patterns.is_empty() {
        return Vec::new();
    }
    let docs = fetch_docs(context, spelling_fallback_requests(&patterns))
        .await
        .into_iter()
        .filter(|doc| matches_query_author(doc, context.query))
        .collect();
    ranked_docs(docs, context.query, context.author_only)
}

pub async fn search_books(query: &str, author_only: bool) -> Result<SearchResponse, String> {
    let normalized_query = normalized_search_query(query);
    if normalized_query.is_empty() {
        return Ok(query_too_short_response(MIN_QUERY_LENGTH));
    }
    if let Some(response) = cached_search(&normalized_query, author_only) {
        return Ok(response);
    }
    let mut context = LookupContext {
        accumulator: SearchAccumulator::new(),
        author_only,
        client: crate::https::client()?,
        parsed_doc_count: 0,
        query: &normalized_query,
    };
    let mut ranked = adaptive_search_ranked(&mut context).await;
    if context.accumulator.successful_requests() == 0 {
        return Err(context.accumulator.failure_message());
    }
    if ranked.is_empty() {
        ranked = spelling_fallback_ranked(&mut context).await;
    }
    let ranked_doc_count = ranked.len();
    let items = search_items_from_ranked_docs(ranked);
    if items.is_empty() {
        context
            .accumulator
            .record_empty_items(context.parsed_doc_count, ranked_doc_count);
    }
    let response = SearchResponse {
        diagnostics: context.accumulator.diagnostics,
        items,
    };
    cache_search(&normalized_query, author_only, response.clone());
    Ok(response)
}

#[cfg(test)]
mod cache_tests {
    use super::cache::{CacheEntry, SearchCache, SearchKey};
    use super::models::SearchResponse;
    use std::time::Duration;
    use web_time::Instant;

    #[test]
    fn repeated_lookup_reuses_a_fresh_response() {
        let now = Instant::now();
        let mut cache = SearchCache::default();
        let response = SearchResponse {
            diagnostics: Vec::new(),
            items: Vec::new(),
        };
        cache.insert(
            SearchKey {
                query: "Dune".to_string(),
                author_only: false,
            },
            CacheEntry {
                saved_at: now,
                response,
            },
        );

        assert!(cache
            .get(
                &SearchKey {
                    query: "Dune".to_string(),
                    author_only: false
                },
                now + Duration::from_secs(1)
            )
            .is_some());
        assert!(cache
            .get(
                &SearchKey {
                    query: "Dune".to_string(),
                    author_only: true
                },
                now + Duration::from_secs(1)
            )
            .is_none());
    }

    #[test]
    fn expired_lookup_is_fetched_again() {
        let now = Instant::now();
        let mut cache = SearchCache::default();
        let response = SearchResponse {
            diagnostics: Vec::new(),
            items: Vec::new(),
        };
        cache.insert(
            SearchKey {
                query: "Dune".to_string(),
                author_only: false,
            },
            CacheEntry {
                saved_at: now,
                response,
            },
        );

        assert!(cache
            .get(
                &SearchKey {
                    query: "Dune".to_string(),
                    author_only: false
                },
                now + Duration::from_secs(301)
            )
            .is_none());
    }
}

#[cfg(all(test, not(target_arch = "wasm32")))]
mod identification_tests {
    use super::fetch::search_request_builder;
    use reqwest::header::USER_AGENT;

    #[test]
    fn native_search_identifies_bartleby_and_its_contact() {
        let client = crate::https::client().expect("client");
        let request = search_request_builder(&client, "https://openlibrary.org/search.json")
            .build()
            .expect("request");
        let identification = request.headers().get(USER_AGENT).expect("user agent");
        let text = identification.to_str().expect("user agent text");
        assert!(text.contains("Bartleby"));
        assert!(text.contains("kripper11@gmail.com"));
    }
}

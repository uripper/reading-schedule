//! Scores, dedupes and orders search results.
//!
//! The query is prepared once per search and each result's author text once
//! per result. The edition title is scored before any edition view is built,
//! so only a winning edition becomes a doc. Sort keys are computed once per
//! result rather than inside every comparison.

use std::collections::HashMap;

use super::{
    doc_text::{doc_title_norm, DocAuthors, DocView},
    editions::{edition_title, into_edition_view},
    models::{primary_author, ScoredDoc, SearchDoc},
    scoring::{normalize_search_text, score_view, PreparedQuery},
    title_author::{title_author_candidates, title_author_match_score, TitleAuthorCandidate},
};

pub const SEARCH_OUTPUT_LIMIT: usize = 12;
const CONFIDENT_MATCH_SCORE: i64 = 950;

/// A strong title or author match is enough to show without further requests.
pub fn has_confident_match(ranked: &[ScoredDoc], author_only: bool) -> bool {
    if author_only {
        return ranked.len() >= SEARCH_OUTPUT_LIMIT;
    }
    ranked
        .first()
        .is_some_and(|entry| entry.score >= CONFIDENT_MATCH_SCORE)
}

struct QueryScorer {
    query: PreparedQuery,
    title_author_candidates: Vec<TitleAuthorCandidate>,
}

struct RankedDocsBuilder {
    author_only: bool,
    best: HashMap<String, ScoredDoc>,
    scorer: QueryScorer,
}

/// A result with its sort keys computed once.
struct SortableDoc {
    dedupe_key: String,
    entry: ScoredDoc,
    title_key: String,
}

/// Scores, dedupes, and orders docs against the query.
///
/// Each work keeps its best-scoring view: the work itself or its matched
/// edition, so a translated edition title wins when it fits the query better.
pub fn ranked_docs(docs: Vec<SearchDoc>, query: &str, author_only: bool) -> Vec<ScoredDoc> {
    let mut builder = RankedDocsBuilder::new(query, author_only);
    for doc in docs {
        add_doc(&mut builder, doc);
    }
    let mut ranked = builder
        .best
        .into_values()
        .map(sortable_doc)
        .collect::<Vec<_>>();
    ranked.sort_by(|left, right| {
        right
            .entry
            .score
            .cmp(&left.entry.score)
            .then_with(|| left.title_key.cmp(&right.title_key))
            .then_with(|| left.dedupe_key.cmp(&right.dedupe_key))
    });
    ranked.into_iter().map(|sortable| sortable.entry).collect()
}

fn sortable_doc(entry: ScoredDoc) -> SortableDoc {
    SortableDoc {
        dedupe_key: dedupe_key(&entry.doc),
        title_key: title_sort_key(&entry.doc),
        entry,
    }
}

fn dedupe_key(doc: &SearchDoc) -> String {
    let doc_key = doc.key.as_deref().unwrap_or_default().trim();
    if !doc_key.is_empty() {
        return doc_key.to_string();
    }
    let title = doc.title.as_deref().unwrap_or_default().trim();
    let author = primary_author(doc);
    if title.is_empty() && author.is_empty() {
        return String::new();
    }
    format!("{title}|{author}")
}

fn title_sort_key(doc: &SearchDoc) -> String {
    doc.title.as_deref().unwrap_or_default().to_lowercase()
}

impl RankedDocsBuilder {
    fn new(query: &str, author_only: bool) -> Self {
        Self {
            author_only,
            best: HashMap::new(),
            scorer: QueryScorer {
                query: PreparedQuery::new(query),
                title_author_candidates: title_author_candidates(query),
            },
        }
    }
}

fn add_doc(builder: &mut RankedDocsBuilder, doc: SearchDoc) {
    let key = dedupe_key(&doc);
    if key.is_empty() {
        return;
    }
    let Some(candidate) = best_view(builder, doc) else {
        return;
    };
    let is_better = builder
        .best
        .get(&key)
        .is_none_or(|current| candidate.score > current.score);
    if is_better {
        builder.best.insert(key, candidate);
    }
}

/// Scores the edition title against the work's score, if the edition has its own title.
fn better_edition_title(
    builder: &RankedDocsBuilder,
    doc: &SearchDoc,
    authors: &DocAuthors,
) -> Option<(i64, String)> {
    let title = edition_title(doc)?;
    let title_norm = normalize_search_text(&title);
    let view = DocView {
        authors,
        doc,
        title_norm: &title_norm,
    };
    Some((builder_score(builder, view), title))
}

fn best_view(builder: &RankedDocsBuilder, doc: SearchDoc) -> Option<ScoredDoc> {
    let authors = DocAuthors::new(&doc);
    let title_norm = doc_title_norm(&doc);
    let work_view = DocView {
        authors: &authors,
        doc: &doc,
        title_norm: &title_norm,
    };
    let work_score = builder_score(builder, work_view);
    let edition =
        better_edition_title(builder, &doc, &authors).filter(|(score, _)| *score > work_score);
    let scored = match edition {
        Some((score, title)) => ScoredDoc {
            doc: into_edition_view(doc, title),
            from_edition: true,
            score,
        },
        None => ScoredDoc {
            doc,
            from_edition: false,
            score: work_score,
        },
    };
    Some(scored).filter(|entry| entry.score > 0)
}

fn builder_score(builder: &RankedDocsBuilder, view: DocView<'_>) -> i64 {
    score_view(view, &builder.scorer.query, builder.author_only)
        + title_author_match_score(view, &builder.scorer.title_author_candidates)
}

#[cfg(test)]
#[path = "ranking_tests.rs"]
mod tests;

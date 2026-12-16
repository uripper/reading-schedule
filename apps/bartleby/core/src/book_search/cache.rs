//! Keeps recently requested book searches in this app instance.

use super::models::SearchResponse;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use web_time::Instant;

const CACHE_LIFETIME: Duration = Duration::from_secs(300);
const CACHE_LIMIT: usize = 64;
static SEARCH_CACHE: OnceLock<Mutex<SearchCache>> = OnceLock::new();

#[derive(Eq, Hash, PartialEq)]
pub struct SearchKey {
    pub query: String,
    pub author_only: bool,
}

pub struct CacheEntry {
    pub saved_at: Instant,
    pub response: SearchResponse,
}

#[derive(Default)]
pub struct SearchCache {
    entries: HashMap<SearchKey, CacheEntry>,
}

impl SearchCache {
    pub fn get(&mut self, key: &SearchKey, now: Instant) -> Option<SearchResponse> {
        self.entries
            .retain(|_, entry| now.duration_since(entry.saved_at) < CACHE_LIFETIME);
        self.entries.get(key).map(|entry| entry.response.clone())
    }

    pub fn insert(&mut self, key: SearchKey, entry: CacheEntry) {
        make_room(&mut self.entries);
        self.entries.insert(key, entry);
    }
}

fn make_room(entries: &mut HashMap<SearchKey, CacheEntry>) {
    if entries.len() >= CACHE_LIMIT {
        entries.clear();
    }
}

pub fn cached_search(query: &str, author_only: bool) -> Option<SearchResponse> {
    let cache = SEARCH_CACHE.get_or_init(|| Mutex::new(SearchCache::default()));
    let key = SearchKey {
        query: query.to_string(),
        author_only,
    };
    cache
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .get(&key, Instant::now())
}

pub fn cache_search(query: &str, author_only: bool, response: SearchResponse) {
    let cache = SEARCH_CACHE.get_or_init(|| Mutex::new(SearchCache::default()));
    let key = SearchKey {
        query: query.to_string(),
        author_only,
    };
    let entry = CacheEntry {
        saved_at: Instant::now(),
        response,
    };
    cache
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .insert(key, entry);
}

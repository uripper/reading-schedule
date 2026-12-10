use std::future::Future;
use std::task::{Context, Poll, Waker};

use serde_json::{json, Value};

use super::dispatch::dispatch;
use crate::host::memory::MemoryHost;

const COMMAND_LIST: &str = include_str!("../../../contracts/src/host-commands.json");
const DESKTOP_ONLY_MESSAGE: &str = "This feature is available in the desktop app.";

fn block_on<T>(future: impl Future<Output = T>) -> T {
    let mut future = Box::pin(future);
    let mut context = Context::from_waker(Waker::noop());
    loop {
        match future.as_mut().poll(&mut context) {
            Poll::Ready(output) => return output,
            Poll::Pending => std::thread::yield_now(),
        }
    }
}

fn command_list() -> Value {
    serde_json::from_str(COMMAND_LIST).expect("host-commands.json must be valid JSON")
}

fn command_names(list: &Value) -> Vec<String> {
    list["commands"]
        .as_object()
        .expect("commands must be an object")
        .values()
        .map(|name| name.as_str().expect("command names are text").to_string())
        .collect()
}

fn desktop_only(list: &Value) -> Vec<String> {
    list["desktopOnly"]
        .as_array()
        .expect("desktopOnly must be a list")
        .iter()
        .map(|name| name.as_str().expect("command names are text").to_string())
        .collect()
}

#[test]
fn every_shared_command_has_a_web_handler() {
    let _guard = crate::sync::engine::ENGINE_TEST_LOCK.lock().unwrap();
    let list = command_list();
    let desktop_only = desktop_only(&list);
    let host = MemoryHost::default();
    for name in command_names(&list)
        .into_iter()
        .filter(|name| !desktop_only.contains(name))
    {
        let outcome = block_on(dispatch(&host, &name, &json!({})));
        assert!(
            !matches!(outcome, Err(ref message) if message.starts_with("Unknown command")),
            "{name} has no web handler"
        );
    }
}

#[test]
fn desktop_only_commands_explain_themselves() {
    let list = command_list();
    let host = MemoryHost::default();
    for name in desktop_only(&list) {
        let outcome = block_on(dispatch(&host, &name, &json!({})));
        assert_eq!(outcome, Err(DESKTOP_ONLY_MESSAGE.to_string()), "{name}");
    }
}

#[test]
fn unknown_commands_are_named() {
    let host = MemoryHost::default();
    let outcome = block_on(dispatch(&host, "no_such_command", &json!({})));
    assert_eq!(outcome, Err("Unknown command: no_such_command".to_string()));
}

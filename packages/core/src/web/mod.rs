//! The browser host's command surface: one `dispatch` over the shared rules, and under
//! the `wasm` feature the `invoke` entry point and the host that keeps its data in the
//! page's JavaScript store.
pub mod dispatch;
#[cfg(test)]
mod dispatch_tests;
#[cfg(feature = "wasm")]
mod js_store;

#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

/// Runs a host command for the web worker. `args_json` is the JSON object of camelCase
/// arguments; the result is the command's JSON, and a failure rejects with its message.
#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub async fn invoke(command: String, args_json: String) -> Result<String, JsValue> {
    let args: serde_json::Value = if args_json.trim().is_empty() {
        serde_json::Value::Null
    } else {
        serde_json::from_str(&args_json)
            .map_err(|error| JsValue::from_str(&format!("Invalid command arguments: {error}")))?
    };
    let value = dispatch::dispatch(&js_store::JsStoreHost, &command, &args)
        .await
        .map_err(|message| JsValue::from_str(&message))?;
    serde_json::to_string(&value).map_err(|error| JsValue::from_str(&error.to_string()))
}

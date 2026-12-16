use std::io::Cursor;

use base64::Engine;
use image::{DynamicImage, GenericImageView, ImageBuffer, ImageFormat, Rgb};

use super::{cover_data_url, shrink_cover, COVER_MAX_HEIGHT_PX, COVER_MAX_WIDTH_PX};

const FIXTURE_COVER_RGB: [u8; 3] = [24, 96, 140];
const UPLOAD_WIDTH_PX: u32 = 2000;
const UPLOAD_HEIGHT_PX: u32 = 3000;

fn png_upload(width: u32, height: u32) -> Vec<u8> {
    let image = DynamicImage::ImageRgb8(ImageBuffer::from_pixel(
        width,
        height,
        Rgb(FIXTURE_COVER_RGB),
    ));
    let mut bytes = Cursor::new(Vec::new());
    image
        .write_to(&mut bytes, ImageFormat::Png)
        .expect("expected png encoding");
    bytes.into_inner()
}

#[test]
fn shrunk_upload_becomes_small_data_url() {
    let upload = png_upload(UPLOAD_WIDTH_PX, UPLOAD_HEIGHT_PX);
    let data_url = cover_data_url(&shrink_cover(&upload).expect("expected shrunk cover"));
    let encoded = data_url
        .strip_prefix("data:image/jpeg;base64,")
        .expect("expected a jpeg data url");
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .expect("expected base64 payload");
    let (width, height) = image::load_from_memory(&bytes)
        .expect("expected a decodable cover")
        .dimensions();
    assert!(width <= COVER_MAX_WIDTH_PX);
    assert!(height <= COVER_MAX_HEIGHT_PX);
}

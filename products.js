// Single public product catalogue. Keep IDs, names and prices in sync with
// APPROVED_PRODUCTS in Code.gs; the backend remains authoritative for prices.
window.PRODUCTS = [
  { id: "black", name: "black", color: "Black", price: 500, image: "Assets/FullBlack.webp", mobileImage: "Assets/mobile/FullBlack.webp", width: 896, height: 1200 },
  { id: "black-white", name: "black & white", color: "Black & White", price: 1000, image: "Assets/BalckWhite.webp", mobileImage: "Assets/mobile/BalckWhite.webp", width: 896, height: 1200 },
  { id: "white-black", name: "White & black", color: "White & Black", price: 1000, image: "Assets/WhiteBlack.webp", mobileImage: "Assets/mobile/WhiteBlack.webp", width: 896, height: 1200 },
  { id: "green", inStock: false, name: "green", color: "Green", price: 500, image: "Assets/FullGreen.webp", mobileImage: "Assets/mobile/FullGreen.webp", width: 896, height: 1200 },
  { id: "green-black", inStock: false, name: "green and balck", color: "Green & Black", price: 500, image: "Assets/GreenBlack.webp", mobileImage: "Assets/mobile/GreenBlack.webp", width: 896, height: 1200 },
  { id: "black-and-green", inStock: false, name: "Black and Green", color: "Black & Green", price: 500, image: "Assets/GreenBlack.webp", mobileImage: "Assets/mobile/GreenBlack.webp", width: 896, height: 1200 }
];

// The All Six image is promotional only and is not an orderable item.
window.FIDGET_DEMO = {
  name: "All Six Designs",
  image: "Assets/AllSix.webp",
  width: 896,
  height: 1200
};

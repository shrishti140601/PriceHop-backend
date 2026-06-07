import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { product_per_platform } from "../utils/apprules.js";
puppeteer.use(StealthPlugin());
const delay = (ms = 3000 + Math.random() * 2000) =>
  new Promise((res) => setTimeout(res, ms));

function buildSearchQuery({ name, specifications, lowerPrice, upperPrice }) {
  const parts = [name]; // always there

  if (specifications) parts.push(specifications);

  if (lowerPrice && upperPrice) {
    parts.push(`between ${lowerPrice} and ${upperPrice}`);
  } else if (lowerPrice) {
    parts.push(`above ${lowerPrice}`);
  } else if (upperPrice) {
    parts.push(`under ${upperPrice}`);
  }

  return parts.join(" ");
}

export const GetLimitedAmazonProducts = async (
  name,
  lowerPrice,
  upperPrice,
  specifications
) => {
  const query = buildSearchQuery({
    name,
    lowerPrice,
    upperPrice,
    specifications,
  });

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
    ],
  });

  const page = await browser.newPage();

  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
      "AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/120.0.0.0 Safari/537.36"
  );
  await page.setViewport({ width: 1366, height: 768 });
  await page.setExtraHTTPHeaders({
    "accept-language": "en-GB,en;q=0.9",
  });

  try {
    await page.goto(`https://www.amazon.in/s?k=${encodeURIComponent(query)}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });

    await delay(4000 + Math.random() * 2000);

    await page.evaluate(() => {
      window.scrollBy(0, window.innerHeight);
    });
    await delay(2000);

    const products = await page.$$eval(
      "div[data-component-type='s-search-result'], [data-cy='title-recipe-sims'], [data-testid='product-card']",
      (items, product_per_platform) =>
        items
          .filter((el) => !el.innerHTML.includes("Sponsored"))
          .slice(0, product_per_platform)
          .map((el) => {
            const anchor =
              el.querySelector("a.a-link-normal.s-line-clamp-2") ||
              el.querySelector("a.a-link-normal") ||
              el.querySelector("a[data-cy='title-recipe-sims']") ||
              el.querySelector("h2 a") ||
              el.querySelector("a.s-link-style");

            const title =
              anchor?.innerText.trim() ||
              anchor?.querySelector("span")?.innerText.trim() ||
              el.querySelector("h2")?.innerText.trim() ||
              el
                .querySelector("[data-cy='title-recipe-sims']")
                ?.innerText.trim() ||
              "";

            const link = anchor
              ? "https://www.amazon.in" + anchor.getAttribute("href")
              : "";

            const asin = el.getAttribute("data-asin") || "";

            const price =
              el
                .querySelector("span.a-price span.a-offscreen")
                ?.innerText.trim() ||
              el.querySelector(".a-price-whole")?.innerText.trim() ||
              el
                .querySelector("[class*='price']:not([class*='basis'])")
                ?.innerText.trim() ||
              "";

            const mrp =
              el
                .querySelector("span.a-price.a-text-price span.a-offscreen")
                ?.innerText.trim() ||
              el
                .querySelector(".a-text-price .a-offscreen")
                ?.innerText.trim() ||
              "";

            const discount =
              el
                .querySelector("div.a-row span:nth-of-type(3)")
                ?.innerText.trim() ||
              el
                .querySelector("[class*='savingsPercentage']")
                ?.innerText.trim() ||
              el
                .querySelector(".s-price-instructions-style span")
                ?.innerText.trim() ||
              "";

            const rating =
              el
                .querySelector(
                  "i[data-cy='reviews-ratings-slot'] span.a-icon-alt"
                )
                ?.innerText.trim() ||
              el.querySelector(".a-icon-alt")?.innerText.trim() ||
              el.querySelector("[class*='rating']")?.innerText.trim() ||
              "";

            const totalReviews =
              el
                .querySelector("a[aria-label*='ratings'] span.a-size-base")
                ?.innerText.trim() ||
              el.querySelector(".a-size-base")?.innerText.trim() ||
              el.querySelector("[class*='review-count']")?.innerText.trim() ||
              "";

            const freeDelivery =
              el
                .querySelector("span[aria-label*='FREE delivery']")
                ?.innerText.trim() || "";
            const fastestDelivery =
              el
                .querySelector("span[aria-label*='fastest delivery']")
                ?.innerText.trim() || "";
            const prime = !!el.querySelector("i.a-icon-prime");

            const variants =
              el
                .querySelector("div.s-color-swatch-container a u")
                ?.innerText.trim() || "";

            const image =
              el.querySelector("img.s-image")?.src ||
              el.querySelector("img")?.src ||
              el.querySelector("img")?.getAttribute("data-src") ||
              "";

            return {
              asin,
              title,
              link,
              price,
              mrp,
              discount,
              rating,
              totalReviews,
              delivery: { freeDelivery, fastestDelivery, prime },
              variants,
              image,
            };
          }),
      product_per_platform
    );

    console.log(`✅ Scraping ${products.length} products...`);

    for (let product of products) {
      if (!product.link) continue;

      const productPage = await browser.newPage();
      await productPage.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
          "AppleWebKit/537.36 (KHTML, like Gecko) " +
          "Chrome/120.0.0.0 Safari/537.36"
      );

      await productPage.goto(product.link, {
        waitUntil: "domcontentloaded",
        timeout: 60000,
      });

      await delay(4000 + Math.random() * 2000);

      const reviews = await productPage.$$eval(
        "li[data-hook='review'], [data-hook='review-list'] > div, .review-item",
        (reviewEls) =>
          reviewEls.map((r) => {
            const reviewer =
              r.querySelector(".a-profile-name")?.textContent.trim() ||
              r.querySelector("[class*='reviewer']")?.textContent.trim() ||
              r.querySelector(".review-author")?.textContent.trim() ||
              "";

            const rating =
              r
                .querySelector("i[data-hook='review-star-rating'] span")
                ?.textContent.trim() ||
              r.querySelector("[class*='star-rating']")?.textContent.trim() ||
              r.querySelector(".review-rating")?.textContent.trim() ||
              "";

            const title =
              r
                .querySelector("a[data-hook='review-title'] span")
                ?.textContent.trim() ||
              r.querySelector(".review-title")?.textContent.trim() ||
              r.querySelector("h3")?.textContent.trim() ||
              "";

            const date =
              r
                .querySelector("span[data-hook='review-date']")
                ?.textContent.trim() ||
              r.querySelector(".review-date")?.textContent.trim() ||
              "";

            const body =
              r
                .querySelector("span[data-hook='review-body']")
                ?.innerText.trim() ||
              r.querySelector(".review-text")?.innerText.trim() ||
              r
                .querySelector("[data-hook='review-body'] span")
                ?.innerText.trim() ||
              "";

            const image =
              r.querySelector("img.review-image-tile")?.src ||
              r.querySelector(".review-image img")?.src ||
              "";

            const helpfulVotes =
              r
                .querySelector("span[data-hook='helpful-vote-statement']")
                ?.textContent.trim() ||
              r.querySelector("[class*='helpful']")?.textContent.trim() ||
              "0";

            return {
              reviewer,
              rating,
              title,
              date,
              body,
              image,
              helpfulVotes,
            };
          }),
        product_per_platform
      );

      product.reviews = reviews;

// Scrape important and useful specifications only
const specs = await productPage.evaluate(() => {
  const specsMap = new Map();

  // Helper to add spec (avoids duplicates)
  const addSpec = (key, value) => {
    if (key && value && key.trim() && value.trim()) {
      const cleanKey = key.replace(/\s+/g, ' ').trim();
      const cleanValue = value.replace(/\s+/g, ' ').trim();
      if (!specsMap.has(cleanKey)) {
        specsMap.set(cleanKey, cleanValue);
      }
    }
  };

  // 1. Technical Specifications Table (Primary source)
  const techSpecRows = document.querySelectorAll(
    "#productDetails_techSpec_section_1 tr, " +
    "#productDetails_techSpec_section_2 tr"
  );
  techSpecRows.forEach(row => {
    const key = row.querySelector("th")?.innerText.trim();
    const value = row.querySelector("td")?.innerText.trim();
    addSpec(key, value);
  });

  // 2. Product Details section
  const detailRows = document.querySelectorAll(
    "#productDetails_detailBullets_sections1 tr"
  );
  detailRows.forEach(row => {
    const key = row.querySelector("th")?.innerText.trim();
    const value = row.querySelector("td")?.innerText.trim();
    addSpec(key, value);
  });

  // 3. Detail Bullets (li format)
  const detailBullets = document.querySelectorAll(
    "#detailBullets_feature_div li"
  );
  detailBullets.forEach(li => {
    const text = li.innerText.trim();
    const colonIndex = text.indexOf(":");
    if (colonIndex > 0) {
      const key = text.substring(0, colonIndex).trim();
      const value = text.substring(colonIndex + 1).trim();
      addSpec(key, value);
    }
  });

  // 4. Additional table formats
  const additionalRows = document.querySelectorAll(
    "#prodDetails tr, " +
    ".prodDetTable tr, " +
    "[data-feature-name='productInformation'] tr"
  );
  additionalRows.forEach(row => {
    const key = row.querySelector("th, .a-span3, td:first-child")?.innerText.trim();
    const value = row.querySelector("td, .a-span9, td:last-child")?.innerText.trim();
    if (key && value && key !== value) {
      addSpec(key, value);
    }
  });

  // 5. Brand information
  const brand = document.querySelector("#bylineInfo")?.innerText.trim();
  if (brand) {
    const brandName = brand.replace(/^(Visit the|Brand:)\s*/i, "").replace(/\s*Store$/i, "");
    addSpec("Brand", brandName);
  }

  // Convert Map to array
  return Array.from(specsMap.entries()).map(([key, value]) => ({
    key,
    value
  }));
});

product.specs = specs;
console.log(`  🔧 Found ${specs.length} specifications`);
      await productPage.close();
    }

    // fs.writeFileSync("amazon_limited_products.json", JSON.stringify(products, null, 2));
    console.log("📄 Saved to amazon_limited_products.json");
    return products;
  } catch (err) {
    console.error("Error:", err.message);
  } finally {
    await browser.close();
  }
};

import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());
import { product_per_platform } from "../utils/apprules.js";
const delay = (ms = 3000 + Math.random() * 2000) =>
  new Promise((res) => setTimeout(res, ms));


function buildSearchQuery({ name,  lowerPrice, upperPrice,specifications }) {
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


export const GetLimitedMyntraProducts = async (name,lowerPrice,upperPrice,specifications) => {
    const query = buildSearchQuery({
  name,
  lowerPrice,upperPrice,
  specifications
});
  const browser = await puppeteer.launch({ headless: true });
  console.log("Browser launched");

  const page = await browser.newPage();

  try {
    // Navigate to products page
    await page.goto(`https://www.myntra.com/${query}`, {
      waitUntil: "networkidle2",
    });
    await new Promise(resolve => setTimeout(resolve, 5000)); 

    // Scrape limited products with robust selectors
    const products = await page.$$eval("li.product-base", (items, product_per_platform) =>
      items.slice(0,product_per_platform).map((el) => {
        // More robust brand extraction
        const brand = el.querySelector(".product-brand")?.innerText.trim() ||
                     el.querySelector("h3")?.innerText.trim() ||
                     el.querySelector("[class*='brand']")?.innerText.trim() || "";
        
        // More robust name extraction
        const name = el.querySelector(".product-product")?.innerText.trim() ||
                    el.querySelector("h4")?.innerText.trim() ||
                    el.querySelector("[class*='product-name']")?.innerText.trim() ||
                    el.querySelector("[class*='title']")?.innerText.trim() || "";
        
        // More robust price extraction
        const price = el.querySelector(".product-discountedPrice")?.innerText.trim() ||
                     el.querySelector(".product-price")?.innerText.trim() ||
                     el.querySelector("[class*='price']:not([class*='strike'])")?.innerText.trim() ||
                     el.querySelector("[class*='discounted']")?.innerText.trim() || "";
        
        // Link extraction
        const link = el.querySelector("a")?.href || "";
        
        // Image extraction with fallbacks
        const image = el.querySelector("img")?.src ||
                     el.querySelector("img")?.getAttribute("data-src") ||
                     el.querySelector("picture img")?.src || "";

        // Additional product info
        const originalPrice = el.querySelector(".product-strike")?.innerText.trim() ||
                             el.querySelector("[class*='strike']")?.innerText.trim() ||
                             el.querySelector("[class*='mrp']")?.innerText.trim() || "";

        const discount = el.querySelector(".product-discountPercentage")?.innerText.trim() ||
                        el.querySelector("[class*='discount']")?.innerText.trim() || "";

        const rating = el.querySelector(".product-ratingsContainer span")?.innerText.trim() ||
                      el.querySelector("[class*='rating']")?.innerText.trim() || "";

        const ratingCount = el.querySelector(".product-ratingsCount")?.innerText.trim() ||
                           el.querySelector("[class*='rating-count']")?.innerText.trim() || "";

        return { brand, name, price, originalPrice, discount, rating, ratingCount, link, image };
      }), product_per_platform
    );

    console.log(`Scraping only ${products.length} products...`);

    // Loop through each product to scrape reviews
    for (let product of products) {
      if (!product.link) continue;

      const productPage = await browser.newPage();
      await productPage.goto(product.link, { waitUntil: "networkidle2",timeout:90000 });
      await new Promise(resolve => setTimeout(resolve, 5000)); 

      // More robust review scraping
      const reviews = await productPage.$$eval(
        ".user-review-main, [class*='review-item'], [class*='user-review'], .review-container > div",
        (reviewEls) => reviewEls.map((r) => {
          // Rating extraction with fallbacks
          const rating = r.querySelector(".user-review-starRating")?.innerText.trim() ||
                        r.querySelector("[class*='star']")?.innerText.trim() ||
                        r.querySelector("[class*='rating']")?.innerText.trim() ||
                        r.querySelector(".rating")?.innerText.trim() || "";

          // Review text extraction
          const reviewText = r.querySelector(".user-review-reviewTextWrapper")?.innerText.trim() ||
                            r.querySelector("[class*='review-text']")?.innerText.trim() ||
                            r.querySelector(".review-content")?.innerText.trim() ||
                            r.querySelector("p")?.innerText.trim() || "";

          // Reviewer name
          const reviewer = r.parentElement?.querySelector(".user-review-left span:first-child")?.innerText.trim() ||
                          r.querySelector(".reviewer-name")?.innerText.trim() ||
                          r.querySelector("[class*='reviewer']")?.innerText.trim() ||
                          r.querySelector("[class*='user-name']")?.innerText.trim() || "";

          // Date extraction
          const date = r.parentElement?.querySelector(".user-review-left span:last-child")?.innerText.trim() ||
                      r.querySelector(".review-date")?.innerText.trim() ||
                      r.querySelector("[class*='date']")?.innerText.trim() || "";

          // Votes extraction
          const thumbsElements = r.parentElement?.querySelectorAll(".user-review-votes .user-review-thumb") || [];
          const downvotes = thumbsElements[0]?.innerText.trim() || "0";
          const upvotes = thumbsElements[1]?.innerText.trim() || "0";

          return { rating, reviewText, reviewer, date, upvotes, downvotes };
        })
      );

      product.reviews = reviews;

await productPage.evaluate(() => {
  window.scrollTo(0, document.body.scrollHeight);
});
await delay(2000);

// Comprehensive Myntra specs scraper
const specs = await productPage.evaluate(() => {
  const specsMap = new Map();

  const addSpec = (key, value) => {
    if (key && value && key.trim() && value.trim()) {
      const cleanKey = key.replace(/\s+/g, ' ').trim();
      const cleanValue = value.replace(/\s+/g, ' ').trim();
      if (!specsMap.has(cleanKey)) {
        specsMap.set(cleanKey, cleanValue);
      }
    }
  };

  // Strategy 1: Product specifications table rows
  document.querySelectorAll('[class*="productSpecifications"] tr, [class*="specs"] tr').forEach(row => {
    const th = row.querySelector('th');
    const td = row.querySelector('td');
    if (th && td) {
      addSpec(th.innerText, td.innerText);
    }
  });

  // Strategy 2: Key-value rows with specific classes
  document.querySelectorAll('[class*="tableContainer"] tr, [class*="specTable"] tr').forEach(row => {
    const key = row.querySelector('[class*="rowKey"], [class*="key"]')?.innerText;
    const value = row.querySelector('[class*="rowValue"], [class*="value"]')?.innerText;
    addSpec(key, value);
  });

  // Strategy 3: Product descriptors (list items)
  document.querySelectorAll('[class*="productDescriptors"] li, [class*="details"] li').forEach(li => {
    const text = li.innerText.trim();
    
    // Check for colon separator
    const colonIndex = text.indexOf(':');
    if (colonIndex > 0 && colonIndex < 50) {
      const key = text.substring(0, colonIndex).trim();
      const value = text.substring(colonIndex + 1).trim();
      addSpec(key, value);
    } else {
      // Check for strong tag (key) followed by text (value)
      const strong = li.querySelector('strong');
      if (strong) {
        const key = strong.innerText.trim();
        const value = li.innerText.replace(key, '').trim();
        addSpec(key, value);
      }
    }
  });

  // Strategy 4: Generic table approach
  document.querySelectorAll('table tr').forEach(row => {
    const cells = row.querySelectorAll('td, th');
    if (cells.length === 2) {
      addSpec(cells[0]?.innerText, cells[1]?.innerText);
    }
  });

  // Strategy 5: Div-based key-value pairs
  document.querySelectorAll('[class*="specification"], [class*="detail"]').forEach(container => {
    const rows = container.querySelectorAll('[class*="row"]');
    rows.forEach(row => {
      const spans = row.querySelectorAll('span');
      if (spans.length >= 2) {
        addSpec(spans[0]?.innerText, spans[1]?.innerText);
      }
    });
  });

  return Array.from(specsMap.entries())
    .filter(([key, value]) => key !== value) // Remove duplicates where key = value
    .map(([key, value]) => ({ key, value }));
});

product.specs = specs;

      await productPage.close();
    }

    // fs.writeFileSync("myntra_limited_products.json", JSON.stringify(products, null, 2));
    console.log(`✅ Saved ${products.length} products to myntra_limited_products.json`);
    // console.log(JSON.stringify(products, null, 2));
    return products;
  } catch (error) {
    console.log("Error:", error.message);
  }
  finally{
   await browser.close();
  }
};

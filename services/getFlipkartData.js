import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());
import { product_per_platform } from "../utils/apprules.js";

const delay = (ms = 3000 + Math.random() * 2000) =>
  new Promise((res) => setTimeout(res, ms));

function buildSearchQuery({ name,  lowerPrice, upperPrice,specifications}) {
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


export const GetLimitedFlipkartProducts = async (name,lowerPrice,upperPrice,specifications) => {
    const query = buildSearchQuery({
  name,
  lowerPrice,upperPrice,
  specifications
});


  const browser = await puppeteer.launch({ headless: false });
  const page = await browser.newPage();

  try {
    const searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(
      query
    )}`;
    await page.goto(searchUrl, { waitUntil: "networkidle2" });
    await delay();

    const products = await page.$$eval(
      "div._1AtVbE, div.cPHDOP div._75nlfW > div, ._2kHMtA, ._13oc-S",
      (items,product_per_platform) => items.slice(0,product_per_platform).map((el) => {
          const link = el.querySelector("a.CGtC98")?.href ||
                      el.querySelector("a._1fQZEK")?.href ||
                      el.querySelector("a")?.href || "";

          const title = el.querySelector("div.KzDlHZ")?.innerText.trim() ||
                       el.querySelector("a.s1Q9rs")?.innerText.trim() ||
                       el.querySelector("._4rR01T")?.innerText.trim() ||
                       el.querySelector("[class*='title']")?.innerText.trim() || "";

          const image = el.querySelector("img.DByuf4")?.src ||
                       el.querySelector("img._396cs4")?.src ||
                       el.querySelector("img")?.src ||
                       el.querySelector("img")?.getAttribute("data-src") || "";

          const price = el.querySelector("div.Nx9bqj._4b5DiR")?.innerText.trim() ||
                       el.querySelector("._30jeq3._1_WHN1")?.innerText.trim() ||
                       el.querySelector("[class*='price']:not([class*='slashed'])")?.innerText.trim() || "";

          const originalPrice = el.querySelector("div.yRaY8j.ZYYwLA")?.innerText.trim() ||
                               el.querySelector("._3I9_wc._27UcVY")?.innerText.trim() ||
                               el.querySelector("[class*='slashed']")?.innerText.trim() || "";

          const discount = el.querySelector("div.UkUFwK span")?.innerText.trim() ||
                          el.querySelector("._3Ay6Sb")?.innerText.trim() ||
                          el.querySelector("[class*='discount']")?.innerText.trim() || "";

          const rating = el.querySelector("div.XQDdHH")?.innerText.trim() ||
                        el.querySelector("._3LWZlK")?.innerText.trim() ||
                        el.querySelector("[class*='rating']")?.innerText.trim() || "";

          const ratingCount = el.querySelector("span.Wphh3N span:first-child")?.innerText.trim() ||
                             el.querySelector("._2_R_DZ span:first-child")?.innerText.trim() || "";

          const reviewCount = el.querySelector("span.Wphh3N span:last-child")?.innerText.trim() ||
                             el.querySelector("._2_R_DZ span:last-child")?.innerText.trim() || "";

          const tag = el.querySelector("div.UzRoYO.CmflSf")?.innerText.trim() ||
                     el.querySelector("[class*='tag']")?.innerText.trim() || "";

          const addToCompare = !!el.querySelector("label.uu79Xy");

          return {
            title,
            link,
            image,
            price,
            originalPrice,
            discount,
            rating,
            ratingCount,
            reviewCount,
            tag,
            addToCompare,
          };
        }),product_per_platform
    );

    console.log(`Found ${products.length} products.`);

    for (let product of products) {
      if (!product.link) continue;

      const productPage = await browser.newPage();
      await productPage.goto(product.link, { waitUntil: "networkidle2",timeout:60000 });
      await delay();

      const reviews = await productPage.$$eval(
        "div.RcXBOT, ._27M-vq, .review-item, [class*='review-container']",
        (reviewEls) => reviewEls.map((r) => {
          const reviewer = r.querySelector("p._2NsDsF")?.innerText.trim() ||
                          r.querySelector("._2V5EHH")?.innerText.trim() ||
                          r.querySelector("[class*='reviewer']")?.innerText.trim() || "";

          const rating = r.querySelector("div.XQDdHH.Ga3i8K")?.innerText.trim() ||
                        r.querySelector("._3LWZlK")?.innerText.trim() ||
                        r.querySelector("[class*='rating']")?.innerText.trim() || "";

          const reviewTitle = r.querySelector("p.z9E0IG")?.innerText.trim() ||
                             r.querySelector("._2-N8zT")?.innerText.trim() ||
                             r.querySelector(".review-title")?.innerText.trim() || "";

          const reviewText = r.querySelector("div.ZmyHeo div")?.innerText.trim() ||
                            r.querySelector("div t-ZTKy")?.innerText.trim() ||
                            r.querySelector(".review-text")?.innerText.trim() ||
                            r.querySelector("div")?.innerText.trim() || "";

          const certified = r.querySelector("span#review- span:first-child")?.innerText.trim() ||
                           r.querySelector("[class*='certified']")?.innerText.trim() || "";

          const location = r.querySelector("span#review- span:last-child")?.innerText.trim() ||
                          r.querySelector("[class*='location']")?.innerText.trim() || "";

          const date = r.querySelector("p._2NsDsF:last-child")?.innerText.trim() ||
                      r.querySelector("[class*='date']")?.innerText.trim() || "";

          const upvotes = r.querySelector("div.qhmk-f div.tl9VpF")?.innerText.trim() ||
                         r.querySelector("[class*='upvote']")?.innerText.trim() || "0";

          const downvotes = r.querySelector("div.qhmk-f div.tl9VpF.aQymJL")?.innerText.trim() ||
                           r.querySelector("[class*='downvote']")?.innerText.trim() || "0";

          const reviewImage = r.querySelector("div.Be4x5X img")?.src ||
                             r.querySelector(".review-image img")?.src || "";

          const permalink = r.querySelector("div._23BI2I a")?.href ||
                           r.querySelector(".review-permalink")?.href || "";

          return {
            reviewer,
            rating,
            reviewTitle,
            reviewText,
            certified,
            location,
            date,
            upvotes,
            downvotes,
            reviewImage,
            permalink,
          };
        })
      );
      

      product.reviews = reviews;

      await productPage.evaluate(() => {
  const specsSection = document.querySelector('[class*="specsSection"], [class*="specifications"]');
  if (specsSection) {
    specsSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});
await delay(2000);
      const specs = await productPage.evaluate(() => {
  const specsMap = new Map();

  const addSpec = (key, value) => {
    if (key && value && key.trim() && value.trim()) {
      specsMap.set(key.trim(), value.trim());
    }
  };

  // Strategy 1: Specifications table (most common)
  document.querySelectorAll('table[class*="spec"], div[class*="spec"] table').forEach(table => {
    table.querySelectorAll('tr').forEach(row => {
      const cells = row.querySelectorAll('td');
      if (cells.length >= 2) {
        addSpec(cells[0]?.innerText, cells[1]?.innerText);
      }
    });
  });

  // Strategy 2: Row-based specs with col classes
  document.querySelectorAll('div[class*="row"], .row').forEach(row => {
    const keyEl = row.querySelector('[class*="col-3"], [class*="col-4"], td:first-child');
    const valueEl = row.querySelector('[class*="col-9"], [class*="col-8"], td:last-child');
    if (keyEl && valueEl) {
      addSpec(keyEl.innerText, valueEl.innerText);
    }
  });

  // Strategy 3: List items with key-value structure
  document.querySelectorAll('li[class*="spec"], div[class*="spec"] li').forEach(li => {
    const text = li.innerText.trim();
    const parts = text.split(':');
    if (parts.length === 2) {
      addSpec(parts[0], parts[1]);
    }
  });

  // Strategy 4: Direct table rows (generic approach)
  document.querySelectorAll('table tr').forEach(row => {
    const cells = row.querySelectorAll('td');
    if (cells.length === 2) {
      const key = cells[0]?.innerText.trim();
      const value = cells[1]?.innerText.trim();
      // Only add if key looks like a spec (not too long)
      if (key && value && key.length < 50 && !key.includes('₹')) {
        addSpec(key, value);
      }
    }
  });

  return Array.from(specsMap.entries()).map(([key, value]) => ({
    key,
    value
  }));
});

product.specs = specs;
      await productPage.close();
    }

    // fs.writeFileSync(
    //   "flipkart_limited_products.json",
    //   JSON.stringify(products, null, 2)
    // );
    console.log("Scraping done. Data saved to flipkart_limited_products.json");
    return products;
  } catch (err) {
    console.error("Error:", err.message);
  }
  finally{
  await browser.close();
  }
};



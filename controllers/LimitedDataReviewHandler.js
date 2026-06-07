import { GetLimitedAmazonProducts } from "../services/getAmazonData.js";
import { GetLimitedFlipkartProducts } from "../services/getFlipkartData.js";
import { GetLimitedMyntraProducts } from "../services/getMyntraData.js";
import OpenAI from "openai";
import "dotenv/config";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function normalizeProduct(item, platform) {
  return {
    platform,
    name: item.title || item.name || "Unknown Product",
    price: item.price || 0,
    originalPrice: item.originalPrice || item.mrp || 0,
    discount: item.discount || null,
    rating: item.rating || null,
    reviews: item.reviews || 0,
    image: item.image || null,
    link: item.link || "#",
    specs: item.specs || null
  };
}

export const GetReviewUsingLimitedData = async (req, res) => {
  try {
    const { name, selectedPlatforms,specifications,lowerPrice,upperPrice } = req.body;
    if (!name && !specifications) {
      return res.status(400).json({ error: "Query parameter is required" });
    }

    console.log(`Searching for: query`);
    console.log(`Selected platforms:`, selectedPlatforms);

    // Fetch products only from selected platforms
    const fetchPromises = [];

    if (selectedPlatforms?.amazon) {
      fetchPromises.push(
        GetLimitedAmazonProducts(name,lowerPrice,upperPrice,specifications)
          .then((items) => ({ platform: "Amazon", items }))
          .catch(() => ({ platform: "Amazon", items: [], error: err.message  }))
      );
    }

    if (selectedPlatforms?.flipkart) {
      fetchPromises.push(
        GetLimitedFlipkartProducts(name,lowerPrice,upperPrice,specifications)
          .then((items) => ({ platform: "Flipkart", items }))
          .catch(() => ({ platform: "Flipkart", items: [] , error: err.message }))
      );
    }

    if (selectedPlatforms?.myntra) {
      fetchPromises.push(
        GetLimitedMyntraProducts(name,lowerPrice,upperPrice,specifications)
          .then((items) => ({ platform: "Myntra", items }))
          .catch(() => ({ platform: "Myntra", items: [] , error: err.message }))
      );
    }

    const results = await Promise.all(fetchPromises);


    const allProducts = results.flatMap(({ platform, items }) =>
      (items || []).map((p) => normalizeProduct(p, platform))
    );

    console.log(`Found ${allProducts.length} total products`);

    if (allProducts.length === 0) {
      return res.status(200).json({
        status: 200,
        message: "No products found",
        data: [],
      });
    }

    const expectedPlatforms = ["Amazon", "Flipkart", "Myntra"];
    const failedPlatforms = [];

    // Check which platforms returned no products
    expectedPlatforms.forEach((platform) => {
      const hasProducts = results.some(
        (res) => res.platform === platform && res.items?.length > 0
      );
      if (!hasProducts) failedPlatforms.push(platform);
    });

    console.log("Failed platforms:", failedPlatforms);



    // Enhanced AI prompt for better product selection
const prompt = `You are an expert product analyst. Analyze these products and select the TOP 5-8 BEST products based on:
- Best price-to-value ratio (considering both price and discount)
- High ratings (prioritize 4.0+) with good review counts
- Specifications match with user requirements (processor, RAM, camera, storage, display, etc.)
- Overall quality and user satisfaction from reviews
- Key technical specifications that stand out

Products to analyze (each includes specs, reviews, pricing):
${JSON.stringify(allProducts, null, 2)}

User Preferences:
- Name: ${name || "Not specified"}
- Price Range: ${lowerPrice || "Min"} - ${upperPrice || "Max"}
- Specifications Required: ${specifications || "Not specified"}

Return ONLY valid JSON in this format:
{
  "bestProducts": [
    {
      "name": "exact product name",
      "platform": "Amazon|Flipkart|Myntra",
      "price": 1234,
      "originalPrice": 1500,
      "discount": "18% off",
      "rating": 4.5,
      "totalReviews": 1200,
      "image": "url",
      "link": "url",
      "keySpecs": {
        "processor": "Snapdragon 8 Gen 2",
        "ram": "8GB",
        "storage": "128GB",
        "display": "6.5 inch AMOLED",
        "camera": "50MP + 12MP",
        "battery": "5000mAh"
      },
      "description": "Why this product is recommended - mention key specs, price advantage, user reviews sentiment, and how it matches user preferences"
    }
  ],
  "comparison": "Brief comparison of top 3 products highlighting their strengths in specs and pricing",
  "finalRecommendation": "Recommend THE BEST product comparing: specifications match, price value, reviews quality, and overall suitability for user needs. Be specific about which specs make it better.",
  "finalRecommendatedLink": "https://..."
}

IMPORTANT:
- Extract and highlight KEY specifications from product specs (processor, RAM, camera, display, battery, etc.)
- Mention specific specs in the description that justify the recommendation
- Compare specs across products to find best value
- Consider if specs match user's specified requirements
- If multiple products have similar ratings, prioritize based on specs and price`;


    console.log(`Sending to AI for analysis...`);

    const aiResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a product analysis expert. Return only valid JSON, no markdown or extra text.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 3000,
    });

    // Parse AI response
    let analysis = {};
    try {
      let raw = aiResponse.choices[0].message.content.trim();

      // Clean up markdown code blocks if present
      raw = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();

      // Extract JSON if there's extra text
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      if (jsonStart !== -1 && jsonEnd !== -1) {
        raw = raw.substring(jsonStart, jsonEnd + 1);
      }

      analysis = JSON.parse(raw);
      console.log(
        `AI selected ${analysis.bestProducts?.length || 0} best products`
      );

      if (!analysis.bestProducts || !Array.isArray(analysis.bestProducts)) {
        throw new Error("Invalid response structure");
      }
    } catch (err) {
      console.error("Error parsing AI response:", err.message);
      return res.status(500).json({ error: "AI returned invalid response" });
    }
    

    return res.status(200).json({
      status: 200,
      message: "Products analyzed successfully",
      data: analysis  || [],
      failedPlatforms,
      allProducts
    });
  } catch (err) {
    console.error("Controller error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

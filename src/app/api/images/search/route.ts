import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query");

    if (!query) {
      return NextResponse.json({ error: "Query required" }, { status: 400 });
    }

    // Try Unsplash first
    const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
    if (unsplashKey && unsplashKey !== "your-unsplash-access-key") {
      const res = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=12`,
        {
          headers: {
            Authorization: `Client-ID ${unsplashKey}`,
          },
        }
      );

      if (res.ok) {
        const data = await res.json();
        const images = data.results.map(
          (img: any) => img.urls.regular || img.urls.small
        );
        return NextResponse.json({ images, source: "unsplash" });
      }
    }

    // Fallback to Pexels
    const pexelsKey = process.env.PEXELS_API_KEY;
    if (pexelsKey && pexelsKey !== "your-pexels-api-key") {
      const res = await fetch(
        `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=12`,
        {
          headers: {
            Authorization: pexelsKey,
          },
        }
      );

      if (res.ok) {
        const data = await res.json();
        const images = data.photos.map((img: any) => img.src.large);
        return NextResponse.json({ images, source: "pexels" });
      }
    }

    // Return placeholder images if no API keys configured
    const placeholders = [
      `https://picsum.photos/seed/${query}1/800/600`,
      `https://picsum.photos/seed/${query}2/800/600`,
      `https://picsum.photos/seed/${query}3/800/600`,
      `https://picsum.photos/seed/${query}4/800/600`,
      `https://picsum.photos/seed/${query}5/800/600`,
      `https://picsum.photos/seed/${query}6/800/600`,
    ];

    return NextResponse.json({ images: placeholders, source: "placeholder" });
  } catch (error) {
    console.error("Image search error:", error);
    return NextResponse.json(
      { error: "Failed to search images" },
      { status: 500 }
    );
  }
}

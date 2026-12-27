
export async function getCoordinates(
  address: string,
  city: string
) {
  const searchAddress = `${address}, ${city}, India`;

  const url = new URL("https://nominatim.openstreetmap.org/search");

  url.searchParams.set("q", searchAddress);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "in");

  const response = await fetch(url.toString(), {
    headers: {
      "User-Agent": "TwiggyGenie/1.0",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Unable to find delivery location.");
  }

  const results = await response.json();

  if (!results.length) {
    throw new Error(
      "Delivery address not found in India. Please enter a more complete address."
    );
  }

  return {
    lat: Number(results[0].lat),
    lng: Number(results[0].lon),
  };
}

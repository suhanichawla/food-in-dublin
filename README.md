# Food in Dublin

A hand-drawn map of independent places to eat in Dublin, with a "Design me a food walk" planner.
It is a static page: no build step, no accounts, no API keys.

## Run it locally

```sh
python3 -m http.server 4174 --bind 127.0.0.1
```

Then open http://127.0.0.1:4174.

## Files

- `index.html`: the page, map and filters
- `walk.js`: the food walk planner
- `data.json`: the places

## The food walk

Pick an area and 4 or 5 stops. The planner chooses nearby places covering a drink, savoury, snacky and sweet.
Times are estimates based on straight-line distance plus 17 to 21 minutes per stop.
"Look for" suggestions are guesses from the type of food. "Order" suggestions come from a source found for that place.

## The data

- Most places come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, available under the Open Database License.
- Brands with four or more Dublin locations, and some large international chains, are left out.
- Pubs and bars with no food information are left out.
- Vegetarian information, opening years and opening hours are missing for many places. Missing means unknown, not "no".
- Ratings are shown for only a handful of places and have not been double-checked.
- Some places may have moved or closed. Check before you travel.

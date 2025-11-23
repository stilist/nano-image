This is a simple utility for [generating images using Gemini](https://ai.google.dev/gemini-api/docs/image-generation) via API.

## Usage

1. [Get an API key](https://aistudio.google.com/api-keys) through AI Studio; this will be the `GEMINI_API_KEY` environment variable
2. [Install Deno](https://deno.com)
3. `deno install`
4. `GEMINI_API_KEY=XXX deno --permission-set=required-permissions nano-image.ts`

This will generate an image with Nano Banana (Gemini 2.5 Flash Image) and put the resulting image in `generated/`, along with a ‘metadata’ file that records the full request and response.

```
20:54:02 Preparing request for gemini-2.5-flash-image...
20:54:02 Submitting request...
20:54:08 Processing response...
> The generated image is a black and white photograph featuring a man striking
a dynamic pose amidst a field of tall grain. He is positioned in front of a
large, abstract sculpture with smooth, curving lines that mix geometric and
organic forms. The sculpture appears to be made of a mottled steel-like
material. The man is wearing form-fitting tights and a loose, flowing top. In
the distance, a dark line of trees separates the field from a city skyline,
which is silhouetted against snow-capped mountains. A few clouds are visible in
the bright sky. The image has a wide, immersive feel, emphasizing the scale of
the landscape and the sculptural elements. The bottom edge of the image
displays the text "KODAK TMX 100".
20:54:09 Response complete
20:54:09 Used 2492 tokens ($0.00): 1049 text in ($0.0003) and 1290 image out ($0.0001)
Saving image 2025-11-22T04:54:09Z...
```

> [!TIP]
> The `--permission-set` flag allows the script to read environment variables, access the internet, read `.markdown` files, and write files to `generated/`. See `deno.json` for specifics.

## Prompting

> [!TIP]
> The script currently doesn’t support sending images in the input.

The script uses the content of `prompt.markdown` as the user prompt for image generation. It supports the same plain-text descriptive prompting as any other Gemini interface.

```
Colored pencil drawing of a ruby throated hummingbird drinking from a flower. Sunny day, vibrant colors.
```

<details>
<summary>Output</summary>

```
14:11:53 Preparing request for gemini-3-pro-image-preview...
14:11:53 Submitting request...
14:12:05 Processing response...
14:12:07 Response complete
14:12:07 Used 1542 tokens ($0.00): 179 text in ($0.0004), 1120 image out ($0.0002), and 152 thought out ($0.0018)
Saving image 2025-11-22T22:12:07Z...
```
</details>

The script offers two ‘directives’ that make prompts more powerful: transclusion and randomization.

**Transclusions** insert the content of a file in `prompts/` into `prompt.txt`.

For example, given

```
@import medium/photography/film
@import medium/photography/film stock/color - kodachrome k-11

Macro image of a ruby throated hummingbird drinking from a flower. Sunny day, vibrant colors.
```

the `@import …` lines will be replaced with what’s in `prompts/medium/film.markdown` and `prompts/medium/film/color - kodachrome k-11.markdown`.

<details>
<summary>With transclusions applied</summary>

```
**CORE DIRECTIVES:**

1. **Rendering:** 8k ultra high resolution. Photos have been printed on fiber-based paper (for B&W) or satin paper (for Color).
2. **Lighting:** Sculptural, ambient, and unretouched. Lighting must reveal surface texture and dimensionality without stylization.
3. **Image frame:** Don't render the edge/rebate unless the user requests it.
4. **Style Command:** You MUST use the following specific stylistic directives. This is the primary driver for the visual output.
  * **Spectral Sensitivity Override:** If the user wants a black & white film stock, the output MUST be completely monochromatic. You must accurately simulate how that specific film translates colors into greyscale values (e.g., Orthochromatic film renders reds as dark grey/black).

**Kodachrome K-11 film stock**

* **Grain Structure:** Fine, but sharp. A distinct improvement over K-1.
* **Dynamic Range:** High. The "Sunny 16" look. Deep, dense blacks that contain little detail ("blocked up"). Bright, piercing highlights.
* **Color Palette:** The "Technicolor" Look. Highly saturated.
  * **Reds:** Deep, crimson, and powerful (the famous "Kodachrome Red").
  * **Blues:** Tend toward Cyan/Turquoise (skies look deep teal).
  * **Skin:** Can appear "bronzed" or slightly orange.
* **Optical Artifacts:** Minimal halation, but high contrast can cause "irradiation" (light spreading) in the very brightest whites.
* **Edge/Rebate:** The famous "Red Border" cardboard mount (if simulating a mounted slide). Film strip edge reads "KODACHROME SAFETY FILM".

Macro image of a ruby throated hummingbird drinking from a flower. Sunny day, vibrant colors.
```
</details>

> [!NOTE]
> Transclusion runs on the content of `prompt.txt`, but not recursively on the files that are transcluded. `@import` lines are not resolved on files within `prompts/`.

**Randomization** makes it easy to experiment with the effect of varying specific descriptors.

```
Crayon drawing of cute monster with @randomColor{} fur making a silly face.
```

This might resolve to

```
Crayon drawing of cute monster with teal fur making a silly face.
```

```
18:03:50 Preparing request for gemini-2.5-flash-image...
18:03:50 Submitting request...
18:03:50 Processing response...
> Here is your crayon drawing of a cute monster!
>
> A whimsical crayon drawing depicts a furry teal monster with a wide, toothy
grin and a long orange tongue sticking out. The monster's eyes are wide and
cartoonish, one looking slightly askew. It has large, pink-lined ears and small
paws. The creature wears a horizontally striped shirt in red, yellow, and blue.
The background features light blue crayon scribbles indicating clouds and a
yellow sun in the upper right corner, against a light blue and white textured
background, giving the impression of a child's drawing.
18:03:58 Response complete
18:03:58 Used 1622 tokens ($0.00): 214 text in ($0.0001) and 1290 image out ($0.0001)
Saving image 2025-11-23T02:03:58Z...
```

> [!NOTE]
> Randomization runs after transclusion. Unlike transclusion, files within `prompts/` *can* use randomization.

There are a few special-purpose randomizers. `@randomN{start, end}` picks a number in the [closed interval](https://en.wikipedia.org/wiki/Interval_(mathematics)#Definitions_and_terminology) *[start, end]*: a random choice of start, end, or any number between them. `@randomOf{"small", "big"}` picks an item from the list of double-quoted options and removes the quotation marks.

All other randomizers are driven by JSON files stored in `prompts/datasets/`. These are loaded with `@randomFromDataset{"JSON file basename"}` — for example, `@randomFromDataset{"cool animals"}` would use `prompts/datasets/cool animals.json`.

JSON files can either be a flat array or an object whose values are flat arrays. For arrays, the randomizer picks a value; for objects, it picks a random key, then a random value from the corresponding array. You can control the key by passing a second argument: `@randomFromDataset{"animals", "mollusca"}` would use the `"mollusca"` array within `animals.json`.

A handful of useful datasets are provided by default, and have dedicated randomizer names. Other than the name there’s no magic —`@randomColor{}` is equivalent to `@randomFromDataset{"color"}`.

* `@randomColor{}`
* `@randomEmotion{}`, `@randomEmotion{"happy"}`
* `@randomEthnicity{}`, `@randomEthnicity{"Africa"}`
* `@randomNationality{}`, `@randomNationality{"EMEA"}`

Look at the corresponding dataset (`prompts/datasets/emotion.json`) to see the names of the keys.

## Configuration

`ASPECT_RATIO` changes the [aspect ratio](https://ai.google.dev/gemini-api/docs/image-generation?batch=file#aspect_ratios) of the generated image.

```shell
GEMINI_API_KEY=XXX ASPECT_RATIO=4:5 deno --permission-set=required-permissions nano-image.ts
```

By default the script uses Nano Banana, because it’s fastest and cheapest. You can switch to Nano Banana Pro (Gemini 3.0 Pro Image) by passing a `MODEL_ID` when you run the script.

```shell
GEMINI_API_KEY=XXX MODEL_ID=gemini-3-pro-image-preview deno --permission-set=required-permissions nano-image.ts
```

Nano Banana Pro supports multiple output resolutions (1K, 2K, 4K); you can control this with the `IMAGE_RESOLUTION` variable. (Nano Banana is always 1K.)

> [!WARNING]
> 4K uses more tokens than 1K / 2K, and has a higher per-token cost. See [the price table](https://ai.google.dev/gemini-api/docs/pricing#gemini-3-pro-image-preview) for specifics.

```shell
GEMINI_API_KEY=XXX MODEL_ID=gemini-3-pro-image-preview IMAGE_RESOLUTION=2K deno --permission-set=required-permissions nano-image.ts
```

You can disable safety filters to reduce (though not bypass) Gemini’s protections.

```shell
GEMINI_API_KEY=XXX DISABLE_SAFETY=true deno --permission-set=required-permissions nano-image.ts
```

The environment variables can be combined.

```shell
GEMINI_API_KEY=XXX \
ASPECT_RATIO=4:5 \
DISABLE_SAFETY=true \
IMAGE_RESOLUTION=4K \
MODEL_ID=gemini-3-pro-image-preview \
deno --permission-set=required-permissions nano-image.ts
```

You can modify the system instruction, which provides high-level direction (‘You are a *x*…’), in `system instruction.markdown`; and the system (model) prompt, which focuses on how to handle user prompts, in `system prompt.markdown`. These files can use transclusion and randomizer directives.

## Examples

<details>
<summary>prompt.txt</summary>

```
@import medium/photography/film
@import medium/photography/filter/polarizer
@import medium/photography/film stock/color - velvia 50
@import medium/photography/format/xpan
@import medium/photography/lens/24mm
@import medium/photography/print stock/c-type - matte

@import scene/avant garde landscape

Lens at f/5 to control depth of field.

@import with description
```
</details>

<details>
<summary>Example resolved prompt</summary>

```
CORE DIRECTIVES:**

1. **Rendering:** 8k ultra high resolution. Photos have been printed on fiber-based paper (for B&W) or satin paper (for Color).
2. **Lighting:** Sculptural, ambient, and unretouched. Lighting must reveal surface texture and dimensionality without stylization.
3. **Image frame:** Don't render the edge/rebate unless the user requests it.
4. **Style Command:** You MUST use the following specific stylistic directives. This is the primary driver for the visual output.
  * **Spectral Sensitivity Override:** If the user wants a black & white film stock, the output MUST be completely monochromatic. You must accurately simulate how that specific film translates colors into greyscale values (e.g., Orthochromatic film renders reds as dark grey/black).

**Circular polarizer filter**

* **Priority:** Contrast and transparency management.
* **Effect 1 (Skies):** Deep Blue Skies. The filter cuts polarized light from the sky, turning a pale blue sky into a deep, rich azure. Clouds pop with intense white contrast against this dark blue.
* **Effect 2 (Reflections):** Reflection Removal. It cuts glare from non-metallic surfaces. Water becomes transparent (revealing rocks/sand beneath) instead of a shiny white surface. Foliage (leaves) looks deeper green because the white shine is removed.
* **Constraint:** Does NOT affect reflections on metal.

**Fujichrome Velvia 50 film stock**

* **Process:** E-6 Slide Film.
* **Grain Structure:** Virtually non-existent.
* **Color Palette:** Hyper-Real. Famous for \"Velvia Blues\" (electric cyan) and \"Velvia Greens\" (lush emerald). Extremely high contrast and saturation.
* **Optical Artifacts:** None. Modern anti-halation layers make this film clinically sharp.
* **Edge/Rebate:** \"RVP 50\".

**XPan film stock**

* **Aspect Ratio:** 65:24 (approx 2.7:1). This is a true panoramic format on 35mm film. It is significantly wider than standard cinema widescreen (2.39:1).
* **Grain:** Visible but moderate (uses standard 35mm stock, just wider).
* **Aesthetic:** Cinematic and narrative. It forces a unique composition where negative space is crucial. Two subjects can be in the same frame while being physically distant.
* **Context:** Use this for cinematic storytelling, wide street scenes, or landscapes where you want a \"letterbox\" movie feel.

**24 mm lens**

* **Category:** Wide / Landscape / Dynamic.
* **Priority:** Context and scale.
* **Distortion:** Noticeable. Objects close to the lens appear unnaturally large; the background appears distant. Vertical lines near the edges may tilt (perspective distortion).
* **Compression:** None / Expansion. Space feels expanded. The distance between the foreground and background is exaggerated.
* **Aesthetic:** Immersive and dramatic. Used for landscapes, architecture, or dynamic, edgy portraits where the viewer feels \"inside\" the scene.
* **Depth of Field:** Deep. Harder to get a blurry background unless the subject is extremely close.

**C-type (chromogenic) matte printing paper**

* **Role:** The Standard Analog Color Print (e.g., Kodak Endura, Fuji Crystal Archive).
* **Chemistry:** Light-sensitive dyes on a resin-coated base.
* **Surface:** Deep Matte. A velvet-like, non-reflective surface.
* **Aesthetic:** Soft and cinematic. It absorbs light rather than reflecting it. Colors are rich but not \"shouting.\" Skin tones look exceptionally smooth because the matte surface hides imperfections.

Portrait of a Bissau-Guinean man captured during a strange, awkward-but-graceful
dance movement. He's in the middle of a flat field of grain that's grown up to
and into the mottled steel scupture he's standing on. The sculpture has smooth
lines, and mixes geometric forms with sinuous organic shapes that vary in
thickness. He's wearing tights and a loose silk top in viridian; the top has a
subtle pattern made of thin lines. A band of trees makes a short, dark line in
the distance; behind it, a city is barely visible on the far horizon, in front
of a snow-capped mountain. A few clouds are in the sky.

Lens at f/5 to control depth of field.

Along with any commentary, your response MUST include
* the generated image
* a description of the generated image, produced *after* it's generated, without reference to the user prompt text
```
</details>

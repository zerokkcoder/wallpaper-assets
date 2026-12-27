import type { WallpaperPack } from "./catalog";

const groups = [
  ["Illustration", /illustrat|gouache|watercolou?r|painting|ukiyo|gongbi|ink art|sketch/i],
  ["Dark", /dark|oled|midnight|night|nocturnal/i],
  ["Nature", /forest|floral|flower|mountain|ocean|nature|sea |botanical|wildlife|landscape/i],
  ["Minimal", /minimal|gradient|negative space/i],
  ["Fantasy", /fantasy|whimsical|surreal|magic|dreamscape/i],
  ["Abstract", /abstract|geometric|optical|fluid/i],
] as const;

export function stylesFor(pack: WallpaperPack) {
  const tags = pack.tags.join(" ");
  const primary = groups.find(([name]) => name.toLowerCase() === pack.seo?.category)?.[0];
  const matched = groups.filter(([, pattern]) => pattern.test(tags)).map(([name]) => name);
  return primary ? [primary, ...matched.filter(name => name !== primary)] : matched;
}

const intros = {
  Illustration: "Browse painted and illustrated phone wallpapers, from delicate ink lines to bold gouache scenes. Preview each design on a lock screen.",
  Dark: "Explore low-light scenes with deep shadows and small accents of color for a quieter phone screen.",
  Nature: "Find a view for your phone among forests, flowers, mountains and open water. Compare the vertical compositions in each set.",
  Minimal: "Explore simple shapes, open space and restrained palettes that leave room for your clock and icons.",
  Fantasy: "Step into imaginary landscapes and surreal stories told across nine coordinated vertical wallpapers per set.",
  Abstract: "Choose a background built from flowing color, optical textures and geometric forms. See how each variation fits a phone."
};

export function collections(packs: WallpaperPack[]) {
  return groups.map(([name]) => ({
    name, slug: name.toLowerCase(), path: "/wallpapers/" + name.toLowerCase() + "/",
    intro: intros[name], packs: packs.filter(pack => stylesFor(pack).includes(name))
  })).filter(group => group.packs.length >= 4);
}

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
  return groups.filter(([, pattern]) => pattern.test(tags)).map(([name]) => name);
}

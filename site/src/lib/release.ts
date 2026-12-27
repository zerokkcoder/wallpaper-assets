const root = "https://github.com/zerokkcoder/wallpaper-assets/releases/download";

export function releaseTag(id: string, tag: unknown) {
  return typeof tag === "string" && /^wallpapers-[0-9]{4,8}$/.test(tag) ? tag : id;
}

export function packAsset(id: string, tag: unknown, file: "sample_1080.jpg" | "4K_Pack.zip") {
  if (!/^pack-[0-9]{8}-[0-9]{6}$/.test(id)) return undefined;
  return root + "/" + releaseTag(id, tag) + "/" + id + "_" + file;
}

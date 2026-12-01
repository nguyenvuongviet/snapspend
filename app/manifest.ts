import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thu chi",
    short_name: "Thu chi",
    description: "Quản lý thu chi & nhật ký ảnh",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#3B82F6",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}

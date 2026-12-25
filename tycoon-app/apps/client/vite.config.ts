import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// prototype: 휴대폰에서 링크 하나로 해 볼 수 있게 그림·글꼴·코드를 HTML 한 장에 담는다.
export default defineConfig(({ mode }) => ({
  base: "./",
  build: mode === "prototype"
    ? { target: "es2022", outDir: "dist/prototype", assetsInlineLimit: 100_000_000, cssCodeSplit: false }
    : { target: "es2022", outDir: mode === "test" ? "dist/test" : "dist/app" },
  plugins: mode === "prototype" ? [viteSingleFile()] : [],
}));

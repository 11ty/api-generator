import { parse } from "parse5";
import Image from "@11ty/eleventy-img";
import Fetch from "@11ty/eleventy-fetch";
import { isSSRFSafeURL } from "ssrfcheck";

const Generators = {
  eleventy: "https://www.11ty.dev/",
  "11ty": "https://www.11ty.dev/",
  hugo: "https://gohugo.io/",
  gatsby: "https://www.gatsbyjs.com/",
  wordpress: "https://wordpress.com/",
  silex: "https://www.silex.me/",
  jekyll: "https://jekyllrb.com/",
  docusaurus: "https://docusaurus.io/",
  gridsome: "https://gridsome.org/",
  vuepress: "https://vuepress.vuejs.org/",
  vitepress: "https://vitepress.dev/",
  hexo: "https://hexo.io/",
  astro: "https://astro.build/",
  lume: "https://lume.land/",
  next: "https://nextjs.org/",
  nuxt: "https://nuxt.com/",
}

class FindGenerator {
  constructor(url) {
    this.url = url;

    if(!this.isFullUrl(url)) {
      throw new Error(`Invalid \`url\`: ${url}`);
    }
  }

  // Rejects invalid urls, local paths, non-http(s) protocols, and literal
  // private/reserved addresses. `autoPrependProtocol` is off so a bare
  // `example.com` stays invalid, the way it was before.
  isFullUrl(url) {
    return isSSRFSafeURL(url, { autoPrependProtocol: false });
  }

  async fetch(fetchOptions = {}) {
    let opts = Object.assign({
      type: "text",
    }, fetchOptions);

    let response = await Fetch(this.url, opts);

    this.html = response;

    return response;
  }

  // <meta name="generator" content="Eleventy v2.0.0">
  findData(rawData) {
    if(rawData) {
      if(typeof rawData !== "string") {
        throw new Error("Argument passed to `findData` must be an HTML string.");
      }

      this.html = rawData;
    } else if(!this.html) {
      throw new Error("You need to call `fetch()` first.");
    }

    let generator;
    let hasGenerator = false;
    let hasNext = false;
    let hasNuxt = false;

    // Depth-first walk in document order; like DOM selectors, it skips <template> content.
    let stack = [parse(this.html)];
    while(stack.length && !hasGenerator) {
      let node = stack.pop();
      let attrs = Object.fromEntries((node.attrs || []).map(({ name, value }) => [name, value]));

      if(node.tagName === "meta" && attrs.name === "generator") {
        hasGenerator = true;
        generator = attrs.content;
      } else if(node.tagName === "script" && attrs.src) {
        hasNext ||= attrs.src.startsWith("/_next/");
        hasNuxt ||= attrs.src.startsWith("/_nuxt/");
      }

      if(node.childNodes) {
        stack.push(...node.childNodes.toReversed());
      }
    }

    if(hasGenerator) {
      return generator;
    }

    // Guess for Next.js
    if(hasNext) {
      return "Next";
    }

    // Guess for Nuxt
    if(hasNuxt) {
      return "Nuxt";
    }

    throw new Error("No <meta name='generator' content> element found.");
  }

  getImageUrl(generatorName) {
    generatorName = generatorName.toLowerCase();

    let url;
    for(let key in Generators) {
      if(generatorName.includes(key)) {
        url = Generators[key];
        break;
      }
    }

    if(url) {
      return `https://v1.indieweb-avatar.11ty.dev/${encodeURIComponent(url)}/`;
    } else {
      // found a generator name but was not supported
      if(generatorName) {
        // notably this is different than no generator found (error state is a transparent image)
        return "./x.svg";
      }

      throw new Error("No indieweb avatar known for generator: " + generatorInfo.name);
    }
  }

  async getImage(generatorName, width) {
    let imageUrl = this.getImageUrl(generatorName);

    let stats = await Image(imageUrl, {
      widths: [width],
      formats: ["auto"],
      dryRun: true,
    });

    let format = Object.keys(stats).pop();
    let stat = stats[format][0];

    return {
      format: format,
      contentType: stat.sourceType,
      body: stat.buffer,
    }
  }
}

export default FindGenerator;

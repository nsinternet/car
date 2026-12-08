/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "b48b5d1c0cb8caea56c636b45591c370"
  }, {
    "url": "pwa-512x512.png",
    "revision": "091cef5d4b153ae073f7bb056bd9a27f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "59d8dae6b3b9ad66ec05586951020a2c"
  }, {
    "url": "index.html",
    "revision": "d11a7b3fe60f4a0655342a83d503c08b"
  }, {
    "url": "icon.svg",
    "revision": "310c7722ba32dee6d7cdbdf3c9d40d50"
  }, {
    "url": "favicon.ico",
    "revision": "5e589c724289db75881f19ec16dd8fb1"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "443aaf20089901c13ffa4123de4fc210"
  }, {
    "url": "src/assets/images/track_desert_canyon_1796718264757.jpg",
    "revision": "35d020a826c24e4a5211a2bb582a4977"
  }, {
    "url": "src/assets/images/hero_street_racer_1796718264810.jpg",
    "revision": "df3c14281181f97cc807e8ff1cb17bb2"
  }, {
    "url": "src/assets/images/garage_showroom_bg_1796718264783.jpg",
    "revision": "b8712cdce9716d1532028ec3a02860e0"
  }, {
    "url": "src/assets/images/app_icon_emblem_1796718265547.jpg",
    "revision": "ec5d148b08b7d47851dd0e5b99595089"
  }, {
    "url": "assets/web-D5vALMF4.js",
    "revision": null
  }, {
    "url": "assets/web-B2UWMZU4.js",
    "revision": null
  }, {
    "url": "assets/index-B4UIfqwf.js",
    "revision": null
  }, {
    "url": "assets/index-AeRqGprL.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "443aaf20089901c13ffa4123de4fc210"
  }, {
    "url": "favicon.ico",
    "revision": "5e589c724289db75881f19ec16dd8fb1"
  }, {
    "url": "icon.svg",
    "revision": "310c7722ba32dee6d7cdbdf3c9d40d50"
  }, {
    "url": "pwa-192x192.png",
    "revision": "59d8dae6b3b9ad66ec05586951020a2c"
  }, {
    "url": "pwa-512x512.png",
    "revision": "091cef5d4b153ae073f7bb056bd9a27f"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "b48b5d1c0cb8caea56c636b45591c370"
  }, {
    "url": "manifest.webmanifest",
    "revision": "0bd8f20a7dd5a224d6d73e79faf0e9ed"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));

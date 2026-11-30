/* One nav for the Kangaboo lab pages in design-lab/ (v3 work is listed first; v2 pages are kept for reference). */
(function () {
  const here = location.pathname.split("/").pop() || "index.html";
  const links = [["kangaboo/index.html", "★ Kangaboo slice"], ["kangaboo-site/index.html", "★ Website"], ["system/index.html", "Visual system"], ["funnel/index.html", "CTA & funnel"], ["asset-manifest/index.html", "Asset manifest"], ["test-kit/index.html", "Test kit"], ["v3/index.html", "v3 explorations"], ["brand-logo/index.html", "Master logo"], ["brand-motion/index.html", "Signature animation"], ["boo.html", "Boo reference"], ["boo-live.html", "Boo alive"], ["v3/nav-lab.html", "Navigation lab"], ["motion.html", "Motion"],
    ["index.html", "v2 direction"], ["brand.html", "v2 brand"], ["app.html", "v2 screens"], ["website.html", "v2 website"], ["current-app.html", "Current app"], ["archive/open-sky.html", "Archive"]];
  const nav = document.createElement("nav");
  nav.className = "lab-nav"; nav.setAttribute("aria-label", "Design lab");
  nav.innerHTML = `<a class="brand" href="v3/index.html" aria-label="Kangaboo design lab"><img src="boo-master/boo-front.png" alt="" style="height:30px"><b style="font-size:17px;font-weight:800;letter-spacing:-.01em">Kangaboo Lab</b></a>` +
    links.map(([h, l]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ""}>${l}</a>`).join("") + `<span class="note">Local only · demo data · not deployed</span>`;
  document.body.prepend(nav);
})();

// mcp-ui host resize for opaque-origin srcdoc iframes.
// @mcp-ui/client cannot measure the iframe; it only grows when content posts
// ui-size-change. Loaded as an external script (CSP blocks inline JS).
// Posts only to the host origins the server stamps on <body> (any, when unset).
(function () {
  function parentOrigins() {
    var raw = (document.body && document.body.getAttribute("data-pb-mcp-parent-origins")) || "";
    var origins = raw.split(/\s+/).filter(Boolean);
    return origins.length ? origins : ["*"];
  }

  function reportSize() {
    var h =
      (document.documentElement && document.documentElement.scrollHeight) ||
      (document.body && document.body.scrollHeight) ||
      0;
    if (!h || !window.parent || window.parent === window) return;
    var message = { type: "ui-size-change", payload: { height: h } };
    parentOrigins().forEach(function (origin) {
      window.parent.postMessage(message, origin);
    });
  }

  window.addEventListener("load", reportSize);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(reportSize).observe(document.documentElement);
  }
  if (document.readyState === "complete") {
    reportSize();
  } else {
    document.addEventListener("DOMContentLoaded", reportSize);
  }
})();

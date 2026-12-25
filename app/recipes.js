// Tabs: links to parts of the page in <nav class="dnr-nav" data-tabs>. Without this script the links work and every part shows.
for (const list of document.querySelectorAll("[data-tabs]")) {
  const tabs = [...list.querySelectorAll('a[href^="#"]')];
  const panelOf = (tab) => document.getElementById(tab.hash.slice(1));
  const choose = (chosen) => {
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", tab === chosen);
      tab.tabIndex = tab === chosen ? 0 : -1;
      panelOf(tab).hidden = tab !== chosen;
    }
  };
  const inAddress = () => tabs.find((tab) => tab.hash === location.hash);

  list.setAttribute("role", "tablist");
  for (const tab of tabs) {
    const panel = panelOf(tab);
    tab.id ||= `${panel.id}-tab`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  }
  choose(inAddress() ?? tabs[0]);

  list.addEventListener("click", (event) => {
    const tab = event.target.closest("a");
    if (!tabs.includes(tab) || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    choose(tab);
  });
  list.addEventListener("keydown", (event) => {
    const at = tabs.indexOf(event.target);
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: -1, " ": at }[event.key];
    if (at < 0 || to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const tab = tabs.at(to % tabs.length);
    choose(tab);
    tab.focus();
  });
  // a link elsewhere on the page that leads to a hidden part
  addEventListener("hashchange", () => inAddress() && choose(inAddress()));
}

// File button: the names of the picked files, in the element that aria-describedby of the input points to
document.addEventListener("change", ({ target }) => {
  if (!target.matches(".dnr-file input[aria-describedby]")) return;
  const names = [...target.files].map((file) => file.name).join(", ");
  document.getElementById(target.getAttribute("aria-describedby")).textContent = names || "No file picked";
});

// Slider: its value, in the <output> with its id in "for"; also the value that the browser brings back after a reload
const showValue = (range) => {
  for (const output of document.querySelectorAll("output")) if (output.htmlFor.contains(range.id)) output.value = range.value;
};
document.addEventListener("input", ({ target }) => target.matches(".dnr-range[id]") && showValue(target));
addEventListener("pageshow", () => document.querySelectorAll(".dnr-range[id]").forEach(showValue));

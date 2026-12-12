# Seokwon Kim — 3D homepage

Live at **https://isacckim.github.io/homepage/** · classic page: https://isacckim.github.io/

An isometric voxel diorama homepage. Every object in the scene is a section of the site:
hover it and a 3D "detection box" appears, the two holographic walls show a preview,
and clicking opens the section in a terminal-style window.

Plain HTML/CSS/JS with three.js vendored in — **no build step**. Push and GitHub Pages serves it.

| Object | Opens |
| --- | --- |
| Voxel me in front of the poster | About me |
| CVPR poster board | Publications |
| X-ray light box | Publications → Medical Imaging |
| Self-driving car with LiDAR | Research experience & skills |
| Message-sign gantry (scrolls the News list) | News |
| Books + graduation cap | Education, service, TA |
| Trophy | Awards |
| Runner heading for the FINISH arch | Running |
| Guitar + amp by the campfire | Music |
| Red postbox | Contact |

## Files

```
index.html                 # all page content (each <article class="page"> is one window)
assets/css/style.css       # styles
assets/js/objects.js       # labels, colours and wall texts for each object  ← edit text here
assets/js/models.js        # the voxel models (procedural, 80 x 80 grid)
assets/js/main.js          # scene, lights, walls, detection boxes, routing
assets/js/vendor/          # three.js r187 + addons bundled into one file (MIT)
assets/fonts/              # DotGothic16 + Nunito (SIL OFL)
assets/img/                # profile, paper figures, running photos
```

## Common edits

- **Add news**: add an `<li>` in `#page-news` in `index.html`. The LED sign over the road reads
  this list automatically. Update the `news.left.lines` preview in `objects.js` if you like.
- **Add a paper**: copy a `<div class="pub" data-tags="3d">` block in `#page-publications`
  (`data-tags` is `3d` or `med` for the filter tabs).
- **Change what the walls say**: `objects.js` (`left` = text wall, `right` = image or big text).
- Links are hash routes, so every section can be shared directly: `#/about`, `#/news`,
  `#/publications`, `#/publications/med`, `#/research`, `#/education`, `#/awards`, `#/running`, `#/music`, `#/contact`.

## Cache busting

`index.html` loads `style.css?v=…` and `main.js?v=…`. When you change CSS or JS, bump that value.
The other JS modules are imported by `main.js`; if a change doesn't show up, hard-refresh.

## Credits

Layout idea (diorama + holographic walls + terminal windows) inspired by
[craftz.dog](https://www.craftz.dog/). All voxel models and code here are original.
three.js © three.js authors (MIT). Fonts: DotGothic16 and Nunito (SIL Open Font License 1.1).

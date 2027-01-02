// Load plugins
const gulp = require("gulp");
const plumber = require("gulp-plumber");
const sass = require("gulp-sass")(require("sass"));
const notify = require("gulp-notify");
const clean = require("gulp-clean");
const rename = require("gulp-rename");
const zip = require("gulp-zip");
const cleanCSS = require("gulp-clean-css");
const uglify = require("gulp-uglify");
const fs = require("fs");
const path = require("path");
const package = require("./package.json");

// Paths
const paths = {
  scss: {
    src: "src/assets/css/*.css",
    dest: "src/assets/css/",
  },
  review_notice_css: {
    src: "src/Admin/ReviewNotice/assets/css/**/*.css",
    dest: "src/Admin/ReviewNotice/assets/css/",
  },
  js: {
    // The negation matters: without it the glob picks up the .min.js files this
    // task just wrote and minifies them again into .min.min.js on every run.
    // vendor/ is third-party code shipped as its distributor built it, and it
    // uses syntax newer than gulp-uglify (uglify-js) parses. The `minify-vendor`
    // task below handles it with terser instead.
    src: [
      "src/assets/js/**/*.js",
      "!src/assets/js/**/*.min.js",
      "!src/assets/js/vendor/**",
    ],
    dest: "src/assets/js/",
  },
  colors: {
    src: "src/assets/css/colors/*.css",
    dest: "src/assets/css/colors/",
  },
};

// Error handler
const onError = function (err) {
  notify.onError({
    title: "Gulp",
    subtitle: "Failure!",
    message: "Error: <%= error.message %>",
    sound: "Basso",
  })(err);
  this.emit("end");
};

// Generate .pot file, then compile every .po into .mo + JED .json.
//
// gulp-wp-pot only reads PHP, so it silently skipped the whole React admin
// panel — roughly 300 user-facing strings that no translator could reach.
// bin/i18n.js shells out to `wp i18n`, which parses PHP and JSX alike, and
// remaps the JS translations onto the built bundle's path so WordPress can
// find them. See that file for the details.
gulp.task("makepot", function (done) {
  const { execFileSync } = require("node:child_process");

  try {
    execFileSync("node", ["bin/i18n.js"], { stdio: "inherit" });
    done();
  } catch (error) {
    onError.call({ emit: () => {} }, error);
    done(error);
  }
});

// Clean zip and build directories
gulp.task("clean-zip", function () {
  return gulp
    .src("./*.zip", {
      read: false,
      allowEmpty: true,
    })
    .pipe(clean());
});

gulp.task("clean-build", function () {
  return gulp
    .src("./build", {
      read: false,
      allowEmpty: true,
    })
    .pipe(clean());
});

// Copy files to build directory
gulp.task("copy", function () {
  return gulp
    .src([
      "./**/*.*",
      "!./build/**",
      "!src/assets/**/*.map",
      "!src/assets/react/**",
      "!src/assets/scss/**",
      "!src/Admin/GutenbergBlock/node_modules/**",
      "!src/Admin/GutenbergBlock/package-lock.json",
      "!src/assets/sass/**",
      "!src/assets/.sass-cache",
      "!./node_modules/**",
      // The React admin's source is NOT shipped. src/Admin/assets/js/darkify-admin.js
      // is a ~775KB minified IIFE, so WordPress.org guideline 4 ("code must be
      // mostly human readable") is satisfied the other way it allows: a link in
      // the readme to a public development location. See the readme's Development
      // section — that repository must stay public and current, or the guideline
      // is unmet however this file is configured.
      "!darkify-react/**",
      // Development notes, not part of the product.
      "!./claude.md",
      "!./CLAUDE.md",
      "!./RELEASING.md",
      "!./v2-library/**",
      "!./test/**",
      "!./.docz/**",
      "!./**/*.zip",
      "!.github",
      "!.vscode",
      "!./readme.md",
      "!.DS_Store",
      "!./**/.DS_Store",
      "!./LICENSE.txt",
      "!./icofont-collection.txt",
      "!./*.lock",
      "!./*.js",
      "!./*.json",
      "!yarn-error.log",
      "!bin/**",
      "!tests/**",
      "!.env",
      "!vendor/bin/**",
      "!vendor/doctrine/**",
      "!vendor/myclabs/**",
      "!vendor/nikic/**",
      "!vendor/phar-io/**",
      "!vendor/phpdocumentor/**",
      "!vendor/phpspec/**",
      "!vendor/phpunit/**",
      "!vendor/sebastian/**",
      "!vendor/theseer/**",
      "!vendor/webmozart/**",
      "!vendor/yoast/**",
      "!.phpunit.result.cache",
      "!.travis.yml",
      "!phpunit.xml.dist",
      "!phpunit.xml",
      "!phpcs.xml",
      "!src/assets/css/fonts/icofont.eot",
      "!src/assets/css/fonts/icofont.svg",
      "!src/assets/css/fonts/icofont.ttf",
      "!src/Admin/GutenbergBlock/.gitignore",
      "!src/Admin/GutenbergBlock/src/**",
      "!src/Admin/GutenbergBlock/package-lock.json",
      "!src/Admin/GutenbergBlock/yarn.lock",
      "!src/Admin/GutenbergBlock/package.json",
      "!icofont.txt",
      "!src/Admin/blocks/src/**",
      "!src/Admin/blocks/node_modules/**",
      "!src/Admin/blocks/package.json",
      "!src/Admin/blocks/yarn.lock",
      "!src/Admin/blocks/package-lock.json",
      "!src/Admin/blocks/index-rtl.css",
      "!src/Admin/blocks/index.js.map",
      "composer.json",
      "!src/Admin/assets/js/index.html",
      "!src/Admin/assets/js/vite.svg",
    ])
    .pipe(gulp.dest("build/darkify/"));
});

// Create a zip file
gulp.task("make-zip", function () {
  return gulp
    .src("./build/**/*.*")
    .pipe(zip(`darkify-v${package.version}.zip`))
    .pipe(gulp.dest("./"));
});

// Clean only minified CSS files
gulp.task("cleanMinifiedCSS", function () {
  return gulp
    .src(`${paths.scss.dest}/*.min.css`, { read: false, allowEmpty: true })
    .pipe(clean());
});

// Clean only minified colors CSS files
gulp.task("cleanColorsCSS", function () {
  return gulp
    .src(`${paths.colors.dest}/*.min.css`, { read: false, allowEmpty: true })
    .pipe(clean());
});
// Clean only minified review notice CSS files
gulp.task("cleanMinifiedReviewNoticeCSS", function () {
  return gulp
    .src(`${paths.review_notice_css.dest}/*.min.css`, {
      read: false,
      allowEmpty: true,
    })
    .pipe(clean());
});

// Clean only minified JavaScript files
gulp.task("cleanMinifiedJs", function () {
  return gulp
    .src(`${paths.js.dest}/*.min.js`, { read: false, allowEmpty: true })
    .pipe(clean());
});

// Minify CSS
gulp.task("minify-css", function () {
  return gulp
    .src(paths.scss.src)
    .pipe(sass().on("error", sass.logError))
    .pipe(cleanCSS({ level: { 1: { all: false }, 2: { all: false } } }))
    .pipe(rename({ suffix: ".min" }))
    .pipe(gulp.dest(paths.scss.dest));
});

// The switch design added in 2.4.0. The small files of the older designs were
// made by hand and differ a little from their sources, so they are left alone:
// building them again would change how those switches look on existing sites.
gulp.task("minify-switcher-css", function () {
  return gulp
    .src("src/assets/css/switcher/modes.css")
    .pipe(cleanCSS())
    .pipe(rename({ suffix: ".min" }))
    .pipe(gulp.dest("src/assets/css/switcher/"));
});

gulp.task("minify-review-notice-css", function () {
  return gulp
    .src(paths.review_notice_css.src)
    .pipe(sass().on("error", sass.logError))
    .pipe(cleanCSS())
    .pipe(rename({ suffix: ".min" }))
    .pipe(gulp.dest(paths.review_notice_css.dest));
});

// Minify JS
/*
 * Minify third-party bundles in src/assets/js/vendor/.
 *
 * Separate from `minify-js` because that task runs gulp-uglify (uglify-js),
 * which only parses ES5 — Dark Reader's dist is newer than that and fails to
 * parse. terser handles it.
 *
 * `comments: /^!/` is not cosmetic: the MIT licence Dark Reader ships under
 * requires its copyright notice to travel with the code, and the notice lives in
 * the `/*!` banner at the top of the vendored file. Dropping it in minification
 * would ship an unlicensed copy.
 */
gulp.task("minify-vendor", async function () {
  const { minify } = require("terser");
  const vendorDir = "src/assets/js/vendor";

  if (!fs.existsSync(vendorDir)) {
    return;
  }

  const files = fs
    .readdirSync(vendorDir)
    .filter((f) => f.endsWith(".js") && !f.endsWith(".min.js"));

  for (const file of files) {
    const input = path.join(vendorDir, file);
    const output = path.join(vendorDir, file.replace(/\.js$/, ".min.js"));
    const result = await minify(fs.readFileSync(input, "utf8"), {
      format: { comments: /^!/ },
    });
    fs.writeFileSync(output, result.code);
    console.log(
      `vendor: ${file} -> ${path.basename(output)} ` +
        `(${Math.round(result.code.length / 1024)} KB)`,
    );
  }
});

gulp.task("minify-js", function () {
  return gulp
    .src(paths.js.src)
    .pipe(uglify())
    .pipe(rename({ suffix: ".min" }))
    .pipe(gulp.dest(paths.js.dest));
});

// Watch for changes
gulp.task("watch", function () {
  gulp.watch(paths.scss.src, gulp.series("cleanMinifiedCSS", "minify-css"));
  gulp.watch(
    paths.review_notice_css.src,
    gulp.series("cleanMinifiedReviewNoticeCSS", "minify-review-notice-css"),
  );
  gulp.watch(paths.js.src, gulp.series("cleanMinifiedJs", "minify-js"));
});

// Export tasks
exports.default = gulp.series(
  "clean-zip",
  "clean-build",
  "cleanMinifiedCSS",
  "cleanMinifiedReviewNoticeCSS",
  "cleanColorsCSS",
  "minify-css",
  "minify-switcher-css",
  "minify-review-notice-css",
  "cleanMinifiedJs",
  "minify-js",
  "minify-vendor",
  "makepot",
  "copy",
  "make-zip",
);
exports.minifyColors = gulp.series("cleanColorsCSS", "minify-css");
exports.minifyCss = gulp.series("cleanMinifiedCSS", "minify-css");
exports.minifyReviewNoticeCss = gulp.series(
  "cleanMinifiedReviewNoticeCSS",
  "minify-review-notice-css",
);
exports.minifyJs = gulp.series("cleanMinifiedJs", "minify-js");
exports.watch = gulp.series("watch");

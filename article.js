
// 取得網址上的文章 ID
const params = new URLSearchParams(window.location.search);
const articleId = params.get("id");
const currentTag = params.get("tag");

// 從 Supabase 讀取文章
(async function() {

  const titleArea = document.querySelector("#article-title");
  const dateArea = document.querySelector("#article-date");
  const contentArea = document.querySelector("#article-content");

  if (!articleId) {
    titleArea.textContent = "找不到這篇文章";
    contentArea.textContent = "請回到分類頁重新選擇。";
    return;
  }

  const { data: article, error } = await supabaseClient
    .from("articles")
    .select("id, category, title, display_date, content, series_name, series_type, series_order")
    .eq("id", articleId)
    .eq("published", true)
    .maybeSingle();

  if (error) {
    console.error("讀取文章失敗：", error);
    titleArea.textContent = "文章載入失敗";
    contentArea.textContent = "請稍後再試。";
    return;
  }

  if (!article) {
    titleArea.textContent = "找不到這篇文章";
    contentArea.textContent = "這篇文章可能不存在，或尚未公開。";
    return;
  }

  // 顯示文章日期
  dateArea.textContent = article.display_date || "";

  // 讀取文章的所有圖片
  const { data: articleImages, error: imagesError } = await supabaseClient
    .from("article_images")
    .select("id, image_url, caption, sort_order")
    .eq("article_id", articleId)
    .order("sort_order", { ascending: true });

  if (imagesError) {
    console.error("讀取文章圖片失敗：", imagesError);
  }
  // 顯示文章標題
  titleArea.textContent = article.title;
  // 顯示文章圖片

const galleryArea = document.querySelector("#article-gallery");

if (galleryArea) {
  galleryArea.replaceChildren();

  if (articleImages && articleImages.length > 0) {
    articleImages.forEach(function(image) {
      const imageElement = document.createElement("img");
      imageElement.src = image.image_url;
      imageElement.alt = image.caption || "文章照片";
      galleryArea.appendChild(imageElement);
    });
  }
}

// 一般分類返回連結
const backCategory = document.querySelector("#back-category");

const categoryPages = {
  dream: "category.html?name=dream",
  story: "category.html?name=story",
  gallery: "category.html?name=gallery",
  birthday: "category.html?name=birthday",
  memories: "category.html?name=memories"
};

if (!article.series_name && backCategory && categoryPages[article.category]) {
  backCategory.href = categoryPages[article.category];
  backCategory.textContent =
    "← 返回" + {
      dream: "夢向設定",
      story: "主要劇情",
      gallery: "記憶迴廊",
      birthday: "三月生日",
      memories: "紀念日"
    }[article.category];
  backCategory.style.display = "inline-block";
}

// 系列閱讀導覽
const seriesNavigation = document.querySelector("#series-navigation");

if (article.series_name && seriesNavigation) {

  seriesNavigation.style.display = "block";

  // 返回系列目錄
  document.querySelector("#back-series").href =
  "series.html?name=" + encodeURIComponent(article.series_name) +
  "&type=" + encodeURIComponent(article.series_type || "main");

  // 讀取同系列已公開文章
  const { data: seriesArticles, error: seriesError } = await supabaseClient
    .from("articles")
    .select("id, title, series_order, created_at")
    .eq("category", article.category)
    .eq("series_name", article.series_name)
    .eq("series_type", article.series_type)
    .eq("published", true)
    .order("series_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (seriesError) {
    console.error("讀取系列文章失敗：", seriesError);
  } else if (seriesArticles) {

    const currentIndex = seriesArticles.findIndex(
      item => item.id === article.id
    );

    const previousLink = document.querySelector("#previous-article");
    const nextLink = document.querySelector("#next-article");

    // 上一篇
    if (currentIndex > 0) {
      previousLink.href =
        "article.html?id=" + encodeURIComponent(
          seriesArticles[currentIndex - 1].id
        );

      previousLink.textContent =
        "← 上一篇：" + seriesArticles[currentIndex - 1].title;

      previousLink.style.display = "inline-block";
    }

    // 下一篇
    if (currentIndex < seriesArticles.length - 1 && currentIndex !== -1) {
      nextLink.href =
        "article.html?id=" + encodeURIComponent(
          seriesArticles[currentIndex + 1].id
        );

      nextLink.textContent =
        "下一篇：" + seriesArticles[currentIndex + 1].title + " →";

      nextLink.style.display = "inline-block";
    }
  }
}

  // 主要劇情：依目前標籤建立上一篇／下一篇
  if (article.category === "story" && currentTag) {

    const seriesNavigation = document.querySelector("#series-navigation");

    if (seriesNavigation) {
      seriesNavigation.style.display = "block";

      // 主要劇情不使用系列目錄連結
      document.querySelector("#back-series").style.display = "none";

      // 讀取同標籤的已公開文章
      const { data: taggedArticles, error: taggedError } = await supabaseClient
        .from("articles")
        .select("id, title, created_at")
        .eq("category", "story")
        .eq("published", true)
        .contains("tags", [currentTag])
        .order("created_at", { ascending: true });

      if (taggedError) {
        console.error("讀取標籤文章失敗：", taggedError);
      } else if (taggedArticles) {

        const currentIndex = taggedArticles.findIndex(
          item => item.id === article.id
        );

        const previousLink = document.querySelector("#previous-article");
        const nextLink = document.querySelector("#next-article");

        // 上一篇
        if (currentIndex > 0) {
          const previousArticle = taggedArticles[currentIndex - 1];

          previousLink.href =
            "article.html?id=" + encodeURIComponent(previousArticle.id) +
            "&tag=" + encodeURIComponent(currentTag);

          previousLink.textContent = "← 上一篇：" + previousArticle.title;
          previousLink.style.display = "inline-block";
        }

        // 下一篇
        if (currentIndex !== -1 && currentIndex < taggedArticles.length - 1) {
          const nextArticle = taggedArticles[currentIndex + 1];

          nextLink.href =
            "article.html?id=" + encodeURIComponent(nextArticle.id) +
            "&tag=" + encodeURIComponent(currentTag);

          nextLink.textContent = "下一篇：" + nextArticle.title + " →";
          nextLink.style.display = "inline-block";
        }
      }
    }
  }

  // 顯示文章內容
  const parsedContent = marked.parse(article.content || "");
  console.log("文章原始內容：", article.content);
  console.log("Markdown 解析結果：", parsedContent);
  contentArea.innerHTML = DOMPurify.sanitize(parsedContent);

  // 修改瀏覽器標題
  document.title = article.title + " | ひみつのこと";

  // 返回原本的分類頁
  document.querySelector("#back-category").href =
    "category.html?name=" +
    encodeURIComponent(article.category);

})();
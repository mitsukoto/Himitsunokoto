
// 取得網址上的文章 ID
const params = new URLSearchParams(window.location.search);
const articleId = params.get("id");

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
    .select("id, category, title, display_date, content")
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
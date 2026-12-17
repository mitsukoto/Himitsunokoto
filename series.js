
(async function() {
  const params = new URLSearchParams(window.location.search);
  const seriesName = params.get("name");
  const seriesType = params.get("type") || "main";

  const titleElement = document.querySelector("#series-title");
  const descriptionElement = document.querySelector("#series-description");
  const messageElement = document.querySelector("#series-message");

  if (!seriesName) {
    titleElement.textContent = "找不到這個系列";
    descriptionElement.textContent = "請回到文字創作重新選擇。";
    messageElement.textContent = "";
    return;
  }

  titleElement.textContent = seriesName;

  const { data: seriesArticles, error } = await supabaseClient
    .from("articles")
    .select("id, title, content, display_date, series_name, series_type, series_order")
    .eq("category", "writing")
    .eq("series_name", seriesName)
    .eq("series_type", seriesType)
    .eq("published", true)
    .order("series_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("讀取系列文章失敗：", error);
    messageElement.textContent = "系列文章載入失敗，請稍後再試。";
    return;
  }

  if (!seriesArticles || seriesArticles.length === 0) {
    descriptionElement.textContent = "這個系列目前沒有已公開的文章。";
    messageElement.textContent = "";
    return;
  }

  descriptionElement.textContent =
  seriesType === "main" ? "主線" : "支線";

  messageElement.replaceChildren();

  seriesArticles.forEach(function(article, index) {
    const card = document.createElement("a");
    card.className = "article-card";
    card.href = "article.html?id=" + encodeURIComponent(article.id);

    const textArea = document.createElement("div");
    textArea.className = "article-card-text";

    const order = document.createElement("span");
    order.className = "article-date";
    order.textContent = `第 ${index + 1} 篇`;

    const title = document.createElement("h3");
    title.textContent = article.title;

    const more = document.createElement("span");
    more.className = "article-more";
    more.textContent = "閱讀文章 →";

    textArea.append(order, title, more);
    card.appendChild(textArea);
    messageElement.appendChild(card);
  });

})();

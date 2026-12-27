
const categories = {
  dream: {
    title: "夢向設定",
    description: "關於我們。"
  },

  story: {
    title: "主要劇情",
    description: "我們的相遇，以及那之後的故事。"
  },

  writing: {
    title: "文字創作",
    description: "書寫下的那些回憶。"
  },

  gallery: {
    title: "記憶迴廊",
    description: "內心珍藏的點點滴滴。"
  },

  birthday: {
    title: "三月的生日慶祝",
    description: "為獨屬於你的日子獻上祝福。"
  },

  memories: {
    title: "值得紀念的日子",
    description: "也許一生都不會忘記的、重要的日子。"
  }
};

const params = new URLSearchParams(window.location.search);
const categoryName = params.get("name");

const category = categories[categoryName];

// 文章分頁設定
const articlesPerPage = 10;
let currentPage = 1;
let currentSelectedTag = "all";

// 計算距離指定日期經過的天數（台灣時間）
function getElapsedDays(dateString) {
  if (!dateString) return null;

  const [year, month, day] = dateString
    .split(".")
    .map(Number);

  const eventDate = Date.UTC(year, month - 1, day);

  const now = new Date();
  const todayString = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);

  const [todayYear, todayMonth, todayDay] = todayString
    .split("-")
    .map(Number);

  const todayDate = Date.UTC(
    todayYear,
    todayMonth - 1,
    todayDay
  );

  if (eventDate > todayDate) return null;

  return Math.floor(
    (todayDate - eventDate) / 86400000
  ) + 1;
}

if (category) {

  document.querySelector("#category-title").textContent =
    category.title;

  document.querySelector("#category-description").textContent =
    category.description;

  document.title = category.title + "｜ひみつのこと";

// 從 Supabase 讀取文章
(async function() {

  const articleList = document.querySelector("#category-message");

  articleList.textContent = "正在載入文章……";

  const { data: categoryArticles, error } = await supabaseClient
    .from("articles")
    .select("id, category, title, display_date, content, tags, sort_order, show_elapsed_days, series_name, series_type, series_order")
    .eq("category", categoryName)
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("display_date", { ascending: false });

  if (error) {
    console.error("讀取文章失敗：", error);
    articleList.textContent = "文章載入失敗，請稍後再試。";
    return;
  }

  articleList.replaceChildren();

  // 建立文章標籤篩選按鈕
  const tagFilterArea = document.querySelector("#article-tag-filters");

  const allTags = [
    ...new Set(
      categoryArticles.flatMap(article => article.tags || [])
    )
  ];

  tagFilterArea.replaceChildren();

  const allButton = document.createElement("button");
  allButton.textContent = "全部";
  allButton.classList.add("active");
  tagFilterArea.appendChild(allButton);

  allTags.forEach(function(tag) {
    const button = document.createElement("button");
    button.textContent = tag;
    tagFilterArea.appendChild(button);
  });

  // 建立文章分頁按鈕
  function renderPagination(totalPages) {
    const pagination = document.querySelector("#article-pagination");
    pagination.replaceChildren();

    if (totalPages <= 1) return;

    // 上一頁
    const prevButton = document.createElement("button");
    prevButton.textContent = "上一頁";
    prevButton.disabled = currentPage === 1;

    prevButton.addEventListener("click", function() {
      currentPage--;
      displayArticles(currentSelectedTag);
    });

    pagination.appendChild(prevButton);

    // 頁碼
    for (let page = 1; page <= totalPages; page++) {
      const pageButton = document.createElement("button");
      pageButton.textContent = page;

      if (page === currentPage) {
        pageButton.classList.add("active");
      }

      pageButton.addEventListener("click", function() {
        currentPage = page;
        displayArticles(currentSelectedTag);
      });

      pagination.appendChild(pageButton);
    }

    // 下一頁
    const nextButton = document.createElement("button");
    nextButton.textContent = "下一頁";
    nextButton.disabled = currentPage === totalPages;

    nextButton.addEventListener("click", function() {
      currentPage++;
      displayArticles(currentSelectedTag);
    });

    pagination.appendChild(nextButton);
}

    // 顯示符合標籤的文章
  function displayArticles(selectedTag) {
  if (selectedTag !== currentSelectedTag) {
    currentPage = 1;
  }

  currentSelectedTag = selectedTag;

  articleList.replaceChildren();

    const filteredArticles = selectedTag === "all"
      ? categoryArticles
      : categoryArticles.filter(article =>
          (article.tags || []).includes(selectedTag)
        );

    // 先整理要顯示的項目
    let displayItems = filteredArticles;

    if (categoryName === "writing") {
      const seriesMap = new Map();
      displayItems = [];
      const seriesTypeOrder = {
        main: 0,
        side: 1
      };

      filteredArticles.forEach(article => {
        if (!article.series_name) {
          displayItems.push({
            type: "article",
            article
          });
          return;
        }

        const seriesKey = article.series_name + "_" + (article.series_type || "main");

        if (!seriesMap.has(seriesKey)) {
          const seriesItem = {
            type: "series",
            name: article.series_name,
            seriesType: article.series_type,
            articles: []
          };

          seriesMap.set(seriesKey, seriesItem);
          displayItems.push(seriesItem);
        }

        seriesMap.get(seriesKey).articles.push(article);
      });
    }

    // 同名系列固定主線在前、支線在後
    if (categoryName === "writing") {
      const seriesNames = [
        ...new Set(
          displayItems
            .filter(item => item.type === "series")
            .map(item => item.name)
        )
      ];

      seriesNames.forEach(name => {
        const mainIndex = displayItems.findIndex(
          item =>
            item.type === "series" &&
            item.name === name &&
            item.seriesType === "main"
        );

        const sideIndex = displayItems.findIndex(
          item =>
            item.type === "series" &&
            item.name === name &&
            item.seriesType === "side"
        );

        if (mainIndex !== -1 && sideIndex !== -1 && mainIndex > sideIndex) {
          const [sideItem] = displayItems.splice(sideIndex, 1);
          displayItems.splice(mainIndex, 0, sideItem);
        }
      });
}

    // 計算分頁（系列整體只算一個項目）
    const totalPages = Math.ceil(
      displayItems.length / articlesPerPage
    );

    if (currentPage > totalPages) {
      currentPage = Math.max(1, totalPages);
    }

    const startIndex = (currentPage - 1) * articlesPerPage;

    const paginatedArticles = displayItems.slice(
      startIndex,
      startIndex + articlesPerPage
    );

    renderPagination(totalPages);

    paginatedArticles.forEach(function(item) {

  // 系列卡片
    if (item.type === "series") {
      const card = document.createElement("a");
      card.className = "article-card series-card";
      card.href =
      "series.html?name=" + encodeURIComponent(item.name) +
      "&type=" + encodeURIComponent(item.seriesType || "main");

      const textArea = document.createElement("div");
      textArea.className = "article-card-text";

      const typeLabel = document.createElement("span");
      typeLabel.className = "series-type";
      typeLabel.textContent =
       item.seriesType === "main" ? "主線" : "支線";

      const title = document.createElement("h3");
      title.textContent = item.name;

      const count = document.createElement("span");
      count.className = "article-more";
      count.textContent = `收錄 ${item.articles.length} 篇 →`;

      textArea.append(typeLabel, title, count);
      card.appendChild(textArea);
      articleList.appendChild(card);

      return;
    }

    // 一般單篇文章
    const article = item.type === "article" ? item.article : item;
    const card = document.createElement("a");
      card.className = "article-card";
      if (["birthday", "gallery", "memories"].includes(categoryName)) {
        card.classList.add("birthday-article-card");
      }
      card.href = "article.html?id=" + encodeURIComponent(article.id);

      if (categoryName === "story" && currentSelectedTag) {
        card.href += "&tag=" + encodeURIComponent(currentSelectedTag);
      }

      // 抓取文章內容中的第一張圖片
      // 建立文字區塊
const textArea = document.createElement("div");
textArea.className = "article-card-text";

// 抓取文章內容中的第一張圖片
      const tempContent = document.createElement("div");
      tempContent.innerHTML = article.content || "";

      const firstImage = tempContent.querySelector("img");

      let previewImage = null;

      if (
        ["birthday", "gallery", "memories"].includes(categoryName) &&
        firstImage
      ) {
        previewImage = document.createElement("img");
        previewImage.src = firstImage.src;
        previewImage.alt = article.title;
        previewImage.className = "article-preview-image";
      }

      // 日期與事件經過天數
      if (article.display_date) {
        const date = document.createElement("span");
        date.className = "article-date";
        date.textContent = article.display_date;

        if (article.show_elapsed_days) {
          const elapsedDays = getElapsedDays(article.display_date);

          if (elapsedDays !== null) {
            date.textContent += `｜第 ${elapsedDays} 天`;
          }
        }

        textArea.appendChild(date);
      }

      // 標題
      const title = document.createElement("h3");
      title.textContent = article.title;

      // 閱讀更多
      const more = document.createElement("span");
      more.className = "article-more";
      more.textContent = "閱讀更多 →";

      // 將文字放進文字區塊
      textArea.append(title, more);

      // 先放文字，再放圖片
      card.appendChild(textArea);

      if (previewImage) {
        card.appendChild(previewImage);
      }
      articleList.appendChild(card);
    });
  }

  // 「全部」按鈕
  allButton.addEventListener("click", function() {
    tagFilterArea.querySelectorAll("button").forEach(button => {
      button.classList.remove("active");
    });

    allButton.classList.add("active");
    displayArticles("all");
  });

  // 各標籤按鈕
  tagFilterArea.querySelectorAll("button:not(.active)").forEach(button => {
    button.addEventListener("click", function() {
      tagFilterArea.querySelectorAll("button").forEach(button => {
        button.classList.remove("active");
      });

      button.classList.add("active");
      displayArticles(button.textContent);
    });
  });

  if (categoryArticles.length === 0) {
    articleList.textContent =
      "這個空間還沒有東西，在這裡偷偷地滾來滾去。";
    return;
  }

    displayArticles("all");

})();

} else {

  document.querySelector("#category-title").textContent =
    "找不到這個分類";

  document.querySelector("#category-description").textContent =
    "請回到首頁重新選擇。";

  document.querySelector("#category-message").textContent =
    "目前沒有這個分類。";

}

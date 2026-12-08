
// 讀取網址中的分類 ID
const params = new URLSearchParams(window.location.search);
const categoryId = params.get("id");

// 讀取設定分類與項目
async function loadSettingItems() {
  const categoryTitle = document.querySelector("#setting-category-title");
  const itemsList = document.querySelector("#setting-items-list");

  if (!categoryId) {
    categoryTitle.textContent = "找不到設定分類";
    itemsList.textContent = "網址中沒有分類資料。";
    return;
  }

  // 取得分類資料
  const { data: category, error: categoryError } = await supabaseClient
    .from("setting_categories")
    .select("id, title")
    .eq("id", categoryId)
    .eq("published", true)
    .maybeSingle();

  if (categoryError) {
    console.error("讀取設定分類失敗：", categoryError);
    itemsList.textContent = "設定分類讀取失敗。";
    return;
  }

  if (!category) {
    categoryTitle.textContent = "找不到設定分類";
    itemsList.textContent = "這個分類不存在或尚未公開。";
    return;
  }

  categoryTitle.textContent = category.title;
  document.title = `${category.title}｜月音夢向設定`;

  // 取得分類底下的設定項目
  const { data: items, error: itemsError } = await supabaseClient
    .from("setting_items")
    .select("id, title, content, sort_order")
    .eq("category_id", categoryId)
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (itemsError) {
    console.error("讀取設定項目失敗：", itemsError);
    itemsList.textContent = "設定項目讀取失敗。";
    return;
  }

  itemsList.replaceChildren();

  if (!items || items.length === 0) {
    itemsList.textContent = "這個分類目前還沒有設定內容。";
    return;
  }

  // 逐一顯示設定項目
  for (const item of items) {
    const itemSection = document.createElement("section");
    itemSection.className = "setting-item";

    const title = document.createElement("h3");
    title.textContent = item.title;
    itemSection.appendChild(title);

    if (item.content) {
    const content = document.createElement("p");
    content.className = "setting-item-content";
    content.textContent = item.content;
    content.style.whiteSpace = "pre-wrap";
    itemSection.appendChild(content);
    }

    // 讀取這個項目的圖片
    const { data: images, error: imageError } = await supabaseClient
      .from("setting_images")
      .select("image_url, caption, sort_order")
      .eq("item_id", item.id)
      .order("sort_order", { ascending: true });

    if (imageError) {
      console.error("讀取設定圖片失敗：", imageError);
    } else if (images && images.length > 0) {
      const imageGallery = document.createElement("div");
      imageGallery.className = "setting-image-gallery";

      images.forEach(image => {
        const imageWrapper = document.createElement("div");
        imageWrapper.className = "setting-image-wrapper";

        const img = document.createElement("img");
        img.src = image.image_url;
        img.alt = image.caption || item.title;
        img.loading = "lazy";

        imageWrapper.appendChild(img);

        if (image.caption) {
          const caption = document.createElement("p");
          caption.textContent = image.caption;
          imageWrapper.appendChild(caption);
        }

        imageGallery.appendChild(imageWrapper);
      });

      itemSection.appendChild(imageGallery);
    }

    itemsList.appendChild(itemSection);
  }
}

loadSettingItems();

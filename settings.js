
// 讀取設定分類
async function loadSettingCategories() {
  const categoryList = document.querySelector("#settings-category-list");

  const { data, error } = await supabaseClient
    .from("setting_categories")
    .select("id, title, sort_order")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("讀取設定分類失敗：", error);
    categoryList.textContent = "設定資料讀取失敗，請稍後再試。";
    return;
  }

  categoryList.replaceChildren();

  if (!data || data.length === 0) {
    categoryList.textContent = "目前還沒有公開的設定分類。";
    return;
  }

  data.forEach(category => {
    const link = document.createElement("a");
    link.className = "setting-category-card";
    link.href = `setting-category.html?id=${encodeURIComponent(category.id)}`;

    const title = document.createElement("h3");
    title.textContent = category.title;

    link.appendChild(title);
    categoryList.appendChild(link);
  });
}

loadSettingCategories();

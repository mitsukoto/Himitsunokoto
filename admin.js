
const form = document.querySelector("#article-form");

// 預約發布欄位
const publishModeInput = document.querySelector("#article-publish-mode");
const scheduledPublishArea = document.querySelector("#scheduled-publish-area");

publishModeInput.addEventListener("change", function () {
  if (publishModeInput.value === "scheduled") {
    scheduledPublishArea.style.display = "block";
  } else {
    scheduledPublishArea.style.display = "none";
  }
});

const titleInput = document.querySelector("#article-title");
const categoryInput = document.querySelector("#article-category");
const dateInput = document.querySelector("#article-date");
const sortOrderInput = document.querySelector("#article-sort-order");
const tagsInput = document.querySelector("#article-tags");
const contentInput = document.querySelector("#article-content");
const avatarLeftInput = document.querySelector("#avatar-left");
const avatarRightInput = document.querySelector("#avatar-right");
const saveAvatarsButton = document.querySelector("#save-avatars");
const avatarMessage = document.querySelector("#avatar-message");
const anniversaryModeInput = document.querySelector("#anniversary-mode");
const anniversaryStartInput = document.querySelector("#anniversary-start-date");
const anniversaryEndInput = document.querySelector("#anniversary-end-date");
const anniversaryEndArea = document.querySelector("#anniversary-end-date-area");
const saveAnniversaryButton = document.querySelector("#save-anniversary");
const anniversaryMessage = document.querySelector("#anniversary-message");
const imageInput = document.querySelector("#article-images");
const existingImagesContainer = document.querySelector("#existing-article-images");

const message = document.querySelector("#save-message");

// 目前正在編輯的文章 ID
let editingArticleId = null;
// 上傳圖片到 Supabase Storage
async function uploadArticleImage(file) {
  if (!file) {
    return null;
  }

  const fileName =
    Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  const { data, error } = await supabaseClient
    .storage
    .from("article-images")
    .upload(fileName, file);

  if (error) {
    console.error("圖片上傳失敗：", error);
    throw error;
  }

  const { data: urlData } = supabaseClient
    .storage
    .from("article-images")
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}

async function uploadAvatarImage(file, side) {
  if (!file) return null;

  const fileName = side + "-" + Date.now() + "-" +
    file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  const { data, error } = await supabaseClient
    .storage
    .from("site-avatars")
    .upload(fileName, file);

  if (error) {
    console.error("頭像上傳失敗：", error);
    throw error;
  }

  const { data: urlData } = supabaseClient
    .storage
    .from("site-avatars")
    .getPublicUrl(data.path);

  return urlData.publicUrl;
}


// 一次上傳多張文章圖片
async function uploadMultipleImages(files) {
  const imageUrls = [];

  for (const file of files) {
    const imageUrl = await uploadArticleImage(file);
    imageUrls.push(imageUrl);
  }

  return imageUrls;
}
// 刪除單張設定圖片
async function deleteSettingImage(imageUrl, imageId) {
  const marker = "/storage/v1/object/public/setting-images/";
  const position = imageUrl.indexOf(marker);

  if (position === -1) {
    throw new Error("無法取得圖片路徑。");
  }

  const imagePath = decodeURIComponent(
    imageUrl.slice(position + marker.length)
  );

  // 刪除資料庫紀錄
  const { error: recordError } = await supabaseClient
    .from("setting_images")
    .delete()
    .eq("id", imageId);

  if (recordError) throw recordError;

  // 刪除 Storage 原始圖片
  const { error: storageError } = await supabaseClient
    .storage
    .from("setting-images")
    .remove([imagePath]);

  if (storageError) throw storageError;
}

// 讀取目前瀏覽器儲存的文章
function getSavedArticles() {
  return JSON.parse(
    localStorage.getItem("moonToneArticles") || "[]"
  );
}


// 新增文章
// 新增或編輯文章
form.addEventListener("submit", async function(event) {

  event.preventDefault();
 

  // 取得發布設定
const publishMode = publishModeInput.value;
const scheduledAtInput = document.querySelector("#article-scheduled-at");

// 預約發布必須設定時間
if (publishMode === "scheduled" && !scheduledAtInput.value) {
  message.textContent = "請設定預定發布時間。";
  return;
}

// 建立文章資料
const articleData = {
  category: categoryInput.value,
  title: titleInput.value.trim(),
  display_date: dateInput.value
    ? dateInput.value.replaceAll("-", ".")
    : "",
  show_elapsed_days: document.querySelector("#article-show-elapsed-days").checked,
  sort_order: Number(sortOrderInput.value) || 0,

  // 發布設定
  published: publishMode === "now",
  scheduled_at: publishMode === "scheduled"
    ? new Date(scheduledAtInput.value).toISOString()
    : null,

  // 系列設定
  series_name: document.querySelector("#article-series-name").value.trim() || null,
  series_type: document.querySelector("#article-series-type").value || null,
  series_order: Number(document.querySelector("#article-series-order").value) || null,

  content: window.articleEditor.getHTML(),
  tags: tagsInput.value
    .split(",")
    .map(tag => tag.trim())
    .filter(tag => tag !== "")
};


  let error = null;

  if (editingArticleId) {
  // 先取得文章原本的內容
  const { data: oldArticle, error: oldArticleError } =
    await supabaseClient
      .from("articles")
      .select("content")
      .eq("id", editingArticleId)
      .maybeSingle();

  if (oldArticleError) {
    console.error("讀取原本文章內容失敗：", oldArticleError);
    message.textContent = "無法讀取原本文章，請稍後再試。";
    return;
  }

  const oldContent = oldArticle?.content || "";
  // 取得舊文章內的圖片網址
  const oldImageUrls = [
    ...oldContent.matchAll(/<img[^>]+src=["']([^"']+)["']/g)
  ].map(match => match[1]);
  // 取得新文章內的圖片網址
  const newContent = articleData.content || "";
  const newImageUrls = [
    ...newContent.matchAll(/<img[^>]+src=["']([^"']+)["']/g)
  ].map(match => match[1]);
  // 找出從文章中移除的圖片
  const removedImageUrls = oldImageUrls.filter(
    url => !newImageUrls.includes(url)
  );
 

  // 更新原本的文章
    const result = await supabaseClient
      .from("articles")
      .update(articleData)
      .eq("id", editingArticleId);

    error = result.error;
    // 清理從 TipTap 文章內容移除的圖片
    if (!error && removedImageUrls.length > 0) {
      for (const imageUrl of removedImageUrls) {
        const { data: otherArticles, error: checkError } =
        await supabaseClient
          .from("articles")
          .select("id, content, cover_url")
          .neq("id", editingArticleId);

        if (checkError) {
          console.error("檢查其他文章圖片失敗：", checkError);
          continue;
        }

        const isUsedElsewhere = otherArticles.some(article =>
          (article.content || "").includes(imageUrl) ||
          article.cover_url === imageUrl
        );
        // 確認是否仍被文章附件圖片使用
        const { data: otherImages, error: imageCheckError } =
          await supabaseClient
            .from("article_images")
            .select("id")
            .eq("image_url", imageUrl);

        if (imageCheckError) {
          console.error("檢查附件圖片使用狀況失敗：", imageCheckError);
          continue;
        }

        if (isUsedElsewhere || otherImages.length > 0) {
        console.log("圖片仍被文章內文或附件使用，保留：", imageUrl);
        continue;
        }

        const marker = "/storage/v1/object/public/article-images/";
        const position = imageUrl.indexOf(marker);

        if (position === -1) {
          console.error("無法辨識圖片路徑：", imageUrl);
          continue;
        }

        const imagePath = decodeURIComponent(
          imageUrl.slice(position + marker.length)
        );

        const { error: storageError } = await supabaseClient
          .storage
          .from("article-images")
          .remove([imagePath]);

        if (storageError) {
          console.error("刪除 TipTap 圖片失敗：", storageError);
        } else {
          console.log("TipTap 圖片已從 Storage 刪除：", imagePath);
        }
      }
}
    // 編輯文章時，將新上傳的圖片加入圖片資料表
    if (!error && uploadedImageUrls.length > 0) {
      const imageRecords = uploadedImageUrls.map((url, index) => ({
        article_id: editingArticleId,
        image_url: url,
        sort_order: index
      }));

      const { error: imageSaveError } = await supabaseClient
        .from("article_images")
        .insert(imageRecords);

      if (imageSaveError) {
        console.error("新增文章圖片失敗：", imageSaveError);
        message.textContent = "文章已修改，但新增圖片失敗。";
        return;
      }
}

  } else {

    // 新增文章
    // 新增文章
    const result = await supabaseClient
      .from("articles")
      .insert([
        {
          ...articleData
        }
      ])
      .select("id")
      .single();

    error = result.error;

    // 取得新文章的 ID
    if (!error) {
      editingArticleId = result.data.id;
  }
  

    error = result.error;

  }

  if (error) {
    console.error("文章儲存失敗：", error);
    message.textContent = "文章儲存失敗，請稍後再試。";
    return;
  }

  if (editingArticleId) {
    message.textContent = "文章修改成功！♡";
  } else {
    message.textContent = "文章新增成功！♡";
  }

  // 重設編輯狀態
  editingArticleId = null;

  // 清空表單
  form.reset();

  // 重新載入文章列表
  await loadAdminArticles();

});

// 管理者登入
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const loginSection = document.querySelector("#login-section");
const articleSection = document.querySelector(".admin-form");

if (loginForm && loginMessage && loginSection && articleSection) {
// 預設隱藏文章管理區
articleSection.style.display = "none";

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const email = document.querySelector("#login-email").value;
  const password = document.querySelector("#login-password").value;

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: password
  });

  if (error) {
    loginMessage.textContent = "登入失敗，請確認 Email 和密碼。";
    return;
  }

  loginMessage.textContent = "登入成功！歡迎回來。";
  loginSection.style.display = "none";
  articleSection.style.display = "block";
  await loadAdminArticles();
  await loadAdminSettingCategories();
});
}
// 檢查目前登入狀態
async function checkLoginStatus() {
  const { data: { session } } = await supabaseClient.auth.getSession();

  if (session) {
    loginSection.style.display = "none";
    articleSection.style.display = "block";
    await loadAdminArticles();
    await loadAdminSettingCategories();
  } else {
    loginSection.style.display = "block";
    articleSection.style.display = "none";
  }
}


// 管理者登出
const logoutButton = document.querySelector("#logout-button");

logoutButton.addEventListener("click", async function() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("登出失敗，請再試一次。");
    return;
  }

  articleSection.style.display = "none";
  loginSection.style.display = "block";
  loginMessage.textContent = "已成功登出。";
});
// 載入雲端文章列表
async function loadAdminArticles() {

  const articleList = document.querySelector("#admin-article-list");

  articleList.textContent = "正在載入文章……";

  const { data: articles, error } = await supabaseClient
    .from("articles")
    .select("id, category, title, display_date, content, published, scheduled_at, cover_url, tags, sort_order, show_elapsed_days, series_name, series_type, series_order")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("讀取文章列表失敗：", error);
    articleList.textContent = "文章載入失敗。";
    return;
  }

  articleList.replaceChildren();

  if (articles.length === 0) {
    articleList.textContent = "目前還沒有文章。";
    return;
  }

  // 建立文章分類區塊
const categoryGroups = new Map();

// 文章分類中文名稱
const categoryNames = {
  dream: "夢向設定",
  story: "主要劇情",
  writing: "文字創作",
  gallery: "記憶迴廊",
  birthday: "三月生日",
  memories: "紀念日"
};

function getCategoryList(categoryName) {
  if (categoryGroups.has(categoryName)) {
    return categoryGroups.get(categoryName);
  }

  const section = document.createElement("section");
  section.className = "admin-article-group";

  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  const displayName = categoryNames[categoryName] || categoryName;
  toggleButton.textContent = "▼ " + displayName;

  const groupContent = document.createElement("div");
  groupContent.className = "admin-article-group-content";

  toggleButton.addEventListener("click", function() {
    const isHidden = groupContent.style.display === "none";

    groupContent.style.display = isHidden ? "block" : "none";
    toggleButton.textContent =
      (isHidden ? "▼ " : "▶ ") + displayName;
  });

  section.append(toggleButton, groupContent);
  articleList.appendChild(section);

  categoryGroups.set(categoryName, groupContent);

  return groupContent;
}

  articles.forEach(function(article) {
    console.log("正在顯示文章：", article);

  const item = document.createElement("div");

  const title = document.createElement("h3");
  title.textContent = article.title;

  const date = document.createElement("p");
  date.textContent = article.display_date || "";

  // 顯示發布狀態
  const publishStatus = document.createElement("p");

  if (article.published) {
    publishStatus.textContent = "狀態：已發布";
    publishStatus.style.color = "#39845b";

  } else if (article.scheduled_at) {
    const scheduledDate = new Date(article.scheduled_at);

    publishStatus.textContent =
      "狀態：預約發布｜" +
      scheduledDate.toLocaleString("zh-TW", {
        timeZone: "Asia/Taipei",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });

    publishStatus.style.color = "#477da8";

  } else {
    publishStatus.textContent = "狀態：草稿";
    publishStatus.style.color = "#888";
}

  const category = document.createElement("p");
  category.textContent = article.category;
  // 顯示文章圖片縮圖


  // 編輯按鈕
  const editButton = document.createElement("button");
  editButton.textContent = "編輯";

  editButton.addEventListener("click", async function() {

    editingArticleId = article.id;

    titleInput.value = article.title;
    categoryInput.value = article.category;
    dateInput.value = article.display_date
  ? article.display_date.replaceAll(".", "-")
  : "";
  document.querySelector("#article-show-elapsed-days").checked =
  article.show_elapsed_days || false;
  // 還原發布設定
  const publishModeInput = document.querySelector("#article-publish-mode");
  const scheduledAtInput = document.querySelector("#article-scheduled-at");
  const scheduledPublishArea = document.querySelector("#scheduled-publish-area");

  if (article.scheduled_at && !article.published) {
    publishModeInput.value = "scheduled";

    const scheduledDate = new Date(article.scheduled_at);

    const localDateTime = new Date(
      scheduledDate.getTime() - scheduledDate.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);

    scheduledAtInput.value = localDateTime;
    scheduledPublishArea.style.display = "block";

  } else if (article.published) {
    publishModeInput.value = "now";
    scheduledAtInput.value = "";
    scheduledPublishArea.style.display = "none";

  } else {
    publishModeInput.value = "draft";
    scheduledAtInput.value = "";
    scheduledPublishArea.style.display = "none";
}
  // 還原系列設定
  document.querySelector("#article-series-name").value =
    article.series_name || "";

  document.querySelector("#article-series-type").value =
    article.series_type || "";

  document.querySelector("#article-series-order").value =
    article.series_order ?? "";
    sortOrderInput.value = article.sort_order ?? 0;
    tagsInput.value = (article.tags || []).join(", ");

if (window.articleEditor) {
  window.articleEditor.commands.setContent(
    window.marked.parse(article.content || "")
  );
}

if (!existingImagesContainer) {
  message.textContent = "目前沒有附加圖片管理區。";
  return;
}
// 載入這篇文章原本的附加圖片
existingImagesContainer.replaceChildren();

const { data: existingImages, error: existingImagesError } =
  await supabaseClient
    .from("article_images")
    .select("id, image_url")
    .eq("article_id", article.id)
    .order("sort_order", { ascending: true });

if (existingImagesError) {
  console.error("讀取文章圖片失敗：", existingImagesError);
  existingImagesContainer.textContent = "圖片載入失敗。";

} else if (existingImages.length > 0) {
  existingImages.forEach(function(image) {
    const imageBox = document.createElement("div");
    imageBox.style.display = "inline-flex";
    imageBox.style.flexDirection = "column";
    imageBox.style.alignItems = "center";
    imageBox.style.margin = "5px";

    const img = document.createElement("img");
    img.src = image.image_url;
    img.alt = article.title;
    img.style.width = "120px";
    img.style.height = "120px";
    img.style.objectFit = "cover";

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "刪除圖片";

    deleteButton.addEventListener("click", async function() {
      const confirmed = confirm("確定要刪除這張圖片嗎？");
      if (!confirmed) return;

      // 刪除資料庫中的圖片紀錄
      const { error: deleteRecordError } = await supabaseClient
        .from("article_images")
        .delete()
        .eq("id", image.id);

      if (deleteRecordError) {
        console.error("刪除圖片紀錄失敗：", deleteRecordError);
        alert("圖片刪除失敗，請稍後再試。");
        return;
      }

      // 確認圖片是否仍被其他文章使用

      // 確認圖片是否仍被其他文章的附件使用
      const { data: otherImages, error: imageCheckError } =
        await supabaseClient
          .from("article_images")
          .select("id")
          .eq("image_url", image.image_url);

      if (imageCheckError) {
        console.error("檢查圖片使用狀況失敗：", imageCheckError);
      } else if (otherImages.length === 0) {

        const marker = "/storage/v1/object/public/article-images/";
        const position = image.image_url.indexOf(marker);

        if (position !== -1) {
          const imagePath = decodeURIComponent(
            image.image_url.slice(position + marker.length)
          );

          const { error: storageError } = await supabaseClient
            .storage
            .from("article-images")
            .remove([imagePath]);

          if (storageError) {
            console.error("刪除 Storage 圖片失敗：", storageError);
          }
        }
      }

      imageBox.remove();
      alert("圖片已刪除！");
    });

    imageBox.append(img, deleteButton);
    existingImagesContainer.appendChild(imageBox);
  });
} else {

  existingImagesContainer.textContent = "這篇文章沒有附加圖片。";
}

    message.textContent = "正在編輯：" + article.title;

    form.scrollIntoView({ behavior: "smooth" });

  });
  // 刪除按鈕
  const deleteButton = document.createElement("button");
  deleteButton.textContent = "刪除";

  
  deleteButton.addEventListener("click", async function() {
    const confirmed = confirm("確定要刪除這篇文章嗎？");

    if (!confirmed) {
      return;
    }

    // 先取得這篇文章的所有圖片網址
    const { data: articleImages, error: imagesError } = await supabaseClient
      .from("article_images")
      .select("image_url")
      .eq("article_id", article.id);

    if (imagesError) {
      console.error("讀取文章圖片失敗：", imagesError);
      alert("無法取得文章圖片，請稍後再試。");
      return;
    }

    // 將封面圖與其他圖片合併，並去除重複網址
    const imageUrls = [
      article.cover_url,
      ...(articleImages || []).map(image => image.image_url)
    ].filter(Boolean);

    const uniqueImageUrls = [...new Set(imageUrls)];

    // 刪除文章資料
    const { error } = await supabaseClient
      .from("articles")
      .delete()
      .eq("id", article.id);

    if (error) {
      console.error("刪除文章失敗：", error);
      alert("刪除失敗，請稍後再試。");
      return;
    }

    // 逐一檢查圖片是否還被其他文章使用
    for (const imageUrl of uniqueImageUrls) {

      const { data: otherArticles, error: checkArticleError } =
        await supabaseClient
          .from("articles")
          .select("id")
          .eq("cover_url", imageUrl);

      const { data: otherImages, error: checkImageError } =
        await supabaseClient
          .from("article_images")
          .select("id")
          .eq("image_url", imageUrl);

      if (checkArticleError || checkImageError) {
        console.error("檢查圖片使用狀況失敗：", checkArticleError || checkImageError);
        continue;
      }

      // 如果其他文章仍在使用，就不刪除圖片
      if (otherArticles.length > 0 || otherImages.length > 0) {
        console.log("圖片仍被其他文章使用，保留圖片：", imageUrl);
        continue;
      }

      // 從公開網址取得 Storage 裡的檔案路徑
      const imagePath = imageUrl.split(
        "/storage/v1/object/public/article-images/"
      )[1];

      if (!imagePath) {
        console.error("無法辨識圖片路徑：", imageUrl);
        continue;
      }

      const { error: imageDeleteError } = await supabaseClient
        .storage
        .from("article-images")
        .remove([decodeURIComponent(imagePath)]);

      if (imageDeleteError) {
        console.error("圖片刪除失敗：", imageDeleteError);
      } else {
        console.log("圖片已從 Storage 刪除：", imagePath);
      }
    }

    alert("文章已刪除！");
    await loadAdminArticles();
  });
  const tags = document.createElement("p");
  tags.textContent = article.tags && article.tags.length > 0
    ? `標籤：${article.tags.join("、")}`
    : "尚無標籤";
  item.append(
  title,
  date,
  publishStatus,
  category,
  tags,
  editButton,
  deleteButton
);
  getCategoryList(article.category).appendChild(item);
  console.log("文章已加入列表：", articleList.innerHTML);

  });

}


saveAvatarsButton.addEventListener("click", async function() {
  avatarMessage.textContent = "正在儲存頭像……";

  try {
    // 讀取目前的頭像設定
    const { data: currentSettings, error: readError } = await supabaseClient
      .from("site_settings")
      .select("avatar_left_url, avatar_right_url")
      .eq("id", 1)
      .single();

    if (readError) throw readError;

    let leftUrl = currentSettings.avatar_left_url;
    let rightUrl = currentSettings.avatar_right_url;

    // 如果有選擇新圖片，就上傳並取得新網址
    if (avatarLeftInput.files.length > 0) {
      leftUrl = await uploadAvatarImage(
        avatarLeftInput.files[0],
        "left"
      );
    }

    if (avatarRightInput.files.length > 0) {
      rightUrl = await uploadAvatarImage(
        avatarRightInput.files[0],
        "right"
      );
    }

    // 儲存新的頭像網址
    const { error: updateError } = await supabaseClient
      .from("site_settings")
      .update({
        avatar_left_url: leftUrl,
        avatar_right_url: rightUrl,
        updated_at: new Date().toISOString()
      })
      .eq("id", 1);

    if (updateError) throw updateError;

    avatarMessage.textContent = "頭像設定已儲存！";

    avatarLeftInput.value = "";
    avatarRightInput.value = "";

  } catch (error) {
    console.error("儲存頭像設定失敗：", error);
    avatarMessage.textContent = "儲存失敗，請查看 Console。";
  }
});


// 載入紀念日設定
async function loadAnniversarySettings() {
  const { data, error } = await supabaseClient
    .from("site_settings")
    .select("anniversary_mode, anniversary_start_date, anniversary_end_date")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("讀取紀念日設定失敗：", error);
    anniversaryMessage.textContent = "讀取設定失敗。";
    return;
  }

  anniversaryModeInput.value = data.anniversary_mode || "today";
  anniversaryStartInput.value = data.anniversary_start_date || "";
  anniversaryEndInput.value = data.anniversary_end_date || "";

  anniversaryEndArea.hidden =
    anniversaryModeInput.value !== "between";
}

// 切換計算模式時顯示或隱藏結束日期
anniversaryModeInput.addEventListener("change", function() {
  anniversaryEndArea.hidden =
    anniversaryModeInput.value !== "between";
});

loadAnniversarySettings();

// 儲存紀念日設定
saveAnniversaryButton.addEventListener("click", async function() {
  const mode = anniversaryModeInput.value;
  const startDate = anniversaryStartInput.value;
  const endDate = anniversaryEndInput.value;

  if (!startDate) {
    alert("請選擇開始日期！");
    return;
  }

  if (mode === "between" && !endDate) {
    alert("請選擇結束日期！");
    return;
  }

  if (mode === "between" && startDate > endDate) {
    alert("開始日期不能晚於結束日期！");
    return;
  }

  anniversaryMessage.textContent = "正在儲存……";

  const { error } = await supabaseClient
    .from("site_settings")
    .update({
      anniversary_mode: mode,
      anniversary_start_date: startDate,
      anniversary_end_date: mode === "between" ? endDate : null,
      updated_at: new Date().toISOString()
    })
    .eq("id", 1);

  if (error) {
    console.error("儲存紀念日設定失敗：", error);
    anniversaryMessage.textContent = "儲存失敗，請查看 Console。";
    return;
  }

  anniversaryMessage.textContent = "紀念日設定已儲存！";
});


// ================================
// 設定分類管理
// ================================

const settingCategoryForm = document.querySelector("#setting-category-form");
const settingCategoryTitleInput = document.querySelector("#setting-category-title");
const settingCategoryMessage = document.querySelector("#setting-category-message");
const adminSettingCategoryList = document.querySelector("#admin-setting-category-list");
const settingItemCategorySelect = document.querySelector("#setting-item-category");
const saveSettingCategoryButton = document.querySelector("#save-setting-category");

// 目前正在編輯的設定分類 ID
let editingSettingCategoryId = null;


// 讀取設定分類
async function loadAdminSettingCategories() {
  adminSettingCategoryList.textContent = "正在載入設定分類……";

  const { data: categories, error } = await supabaseClient
    .from("setting_categories")
    .select("id, title, sort_order, published, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("讀取設定分類失敗：", error);
    adminSettingCategoryList.textContent = "設定分類載入失敗。";
    return;
  }

  // 更新設定項目的分類選單
  const previousValue = settingItemCategorySelect.value;

  settingItemCategorySelect.replaceChildren();

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "請選擇分類";
  settingItemCategorySelect.appendChild(defaultOption);

  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.title;
    settingItemCategorySelect.appendChild(option);
  });

  if (categories.some(category => category.id === previousValue)) {
    settingItemCategorySelect.value = previousValue;
  }

  // 顯示分類列表
  adminSettingCategoryList.replaceChildren();

  if (categories.length === 0) {
    adminSettingCategoryList.textContent = "目前還沒有設定分類。";
    return;
  }

  categories.forEach(category => {
    const item = document.createElement("div");
    item.className = "admin-setting-category";

    const title = document.createElement("h4");
    title.textContent = category.title;

    const status = document.createElement("p");
    status.textContent = category.published ? "公開中" : "已隱藏";

    // 編輯分類
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "編輯";

    editButton.addEventListener("click", function() {
      editingSettingCategoryId = category.id;
      settingCategoryTitleInput.value = category.title;
      saveSettingCategoryButton.textContent = "儲存分類修改";
      settingCategoryMessage.textContent = "正在編輯：" + category.title;

      settingCategoryForm.scrollIntoView({
        behavior: "smooth"
      });
    });

    // 刪除分類
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "刪除";

    deleteButton.addEventListener("click", async function() {
      const confirmed = confirm(
        `確定要刪除「${category.title}」嗎？\n\n這個分類底下的設定項目和圖片資料也會一起刪除。`
      );

      if (!confirmed) return;

      try {
        // 先取得分類底下的設定項目
        const { data: items, error: itemsError } = await supabaseClient
          .from("setting_items")
          .select("id")
          .eq("category_id", category.id);

        if (itemsError) throw itemsError;

        const itemIds = items.map(item => item.id);

        // 取得這些項目的圖片網址
        let imageUrls = [];

        if (itemIds.length > 0) {
          const { data: images, error: imagesError } = await supabaseClient
            .from("setting_images")
            .select("image_url")
            .in("item_id", itemIds);

          if (imagesError) throw imagesError;

          imageUrls = [...new Set(
            images.map(image => image.image_url).filter(Boolean)
          )];
        }

        // 刪除 Storage 中的設定圖片
        const imagePaths = imageUrls
          .map(url => {
            const marker = "/storage/v1/object/public/setting-images/";
            const position = url.indexOf(marker);

            return position === -1
              ? null
              : decodeURIComponent(url.slice(position + marker.length));
          })
          .filter(Boolean);

        if (imagePaths.length > 0) {
          const { error: storageError } = await supabaseClient
            .storage
            .from("setting-images")
            .remove(imagePaths);

          if (storageError) throw storageError;
        }

        // 刪除分類，底下的項目及圖片紀錄會由資料庫連動刪除
        const { error: deleteError } = await supabaseClient
          .from("setting_categories")
          .delete()
          .eq("id", category.id);

        if (deleteError) throw deleteError;

        settingCategoryMessage.textContent = "分類已刪除！";
        await loadAdminSettingCategories();

      } catch (error) {
        console.error("刪除設定分類失敗：", error);
        alert("刪除失敗，請查看 Console。");
      }
    });

    item.append(title, status, editButton, deleteButton);
    adminSettingCategoryList.appendChild(item);
  });
}


// 新增或編輯設定分類
settingCategoryForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const title = settingCategoryTitleInput.value.trim();

  if (!title) {
    alert("請輸入分類名稱！");
    return;
  }

  settingCategoryMessage.textContent = "正在儲存……";

  let result;

  if (editingSettingCategoryId) {
    result = await supabaseClient
      .from("setting_categories")
      .update({
        title: title,
        updated_at: new Date().toISOString()
      })
      .eq("id", editingSettingCategoryId);
  } else {
    result = await supabaseClient
      .from("setting_categories")
      .insert({
        title: title,
        published: true
      });
  }

  if (result.error) {
    console.error("儲存設定分類失敗：", result.error);
    settingCategoryMessage.textContent = "儲存失敗，請查看 Console。";
    return;
  }

  settingCategoryMessage.textContent = editingSettingCategoryId
    ? "分類修改成功！"
    : "分類新增成功！";

  editingSettingCategoryId = null;
  settingCategoryForm.reset();
  saveSettingCategoryButton.textContent = "＋ 新增分類";

  await loadAdminSettingCategories();
});


// ================================
// 設定項目管理
// ================================

const settingItemForm = document.querySelector("#setting-item-form");
const settingItemTitleInput = document.querySelector("#setting-item-title");
const settingItemContentInput = document.querySelector("#setting-item-content");
const settingItemImagesInput = document.querySelector("#setting-item-images");
const settingItemSortInput = document.querySelector("#setting-item-sort");
const settingItemPublishedInput = document.querySelector("#setting-item-published");
const settingItemMessage = document.querySelector("#setting-item-message");
const adminSettingItemList = document.querySelector("#admin-setting-item-list");

let editingSettingItemId = null;


// 上傳設定圖片
async function uploadSettingImages(files) {
  const imageUrls = [];

  for (const file of files) {
    const fileName =
      Date.now() + "-" +
      Math.random().toString(36).slice(2, 8) + "-" +
      file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const { data, error } = await supabaseClient
      .storage
      .from("setting-images")
      .upload(fileName, file);

    if (error) {
      console.error("設定圖片上傳失敗：", error);
      throw error;
    }

    const { data: urlData } = supabaseClient
      .storage
      .from("setting-images")
      .getPublicUrl(data.path);

    imageUrls.push(urlData.publicUrl);
  }

  return imageUrls;
}


// 讀取指定分類底下的設定項目
async function loadAdminSettingItems() {
  const categoryId = settingItemCategorySelect.value;

  adminSettingItemList.replaceChildren();

  if (!categoryId) {
    adminSettingItemList.textContent = "請先選擇設定分類。";
    return;
  }

  adminSettingItemList.textContent = "正在載入設定項目……";

  const { data: items, error } = await supabaseClient
    .from("setting_items")
    .select("id, title, content, sort_order, published")
    .eq("category_id", categoryId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("讀取設定項目失敗：", error);
    adminSettingItemList.textContent = "設定項目載入失敗。";
    return;
  }

  adminSettingItemList.replaceChildren();

  if (items.length === 0) {
    adminSettingItemList.textContent = "這個分類目前還沒有設定項目。";
    return;
  }

  for (const item of items) {
    const itemBox = document.createElement("div");
    itemBox.className = "admin-setting-item";

    const title = document.createElement("h4");
    title.textContent = item.title;

    const content = document.createElement("p");
    content.textContent = item.content || "沒有文字內容。";

    const status = document.createElement("p");
    status.textContent = item.published ? "公開中" : "已隱藏";

    // 讀取圖片縮圖
    const { data: images, error: imageError } = await supabaseClient
      .from("setting_images")
      .select("id, image_url")
      .eq("item_id", item.id)
      .order("sort_order", { ascending: true });
      console.log("設定圖片資料：", images);

    if (imageError) {
      console.error("讀取設定圖片失敗：", imageError);
    } else if (images && images.length > 0) {
      const imagePreview = document.createElement("div");

      images.forEach(image => {
        const imageWrapper = document.createElement("div");
        imageWrapper.style.display = "inline-flex";
        imageWrapper.style.flexDirection = "column";
        imageWrapper.style.alignItems = "center";
        imageWrapper.style.margin = "5px";

        const img = document.createElement("img");
        img.src = image.image_url;
        img.alt = item.title;
        img.style.width = "90px";
        img.style.height = "90px";
        img.style.objectFit = "cover";

        // 刪除按鈕
        const deleteImageButton = document.createElement("button");
        deleteImageButton.type = "button";
        deleteImageButton.textContent = "刪除";

        deleteImageButton.addEventListener("click", async function() {
          const confirmed = confirm("確定要刪除這張圖片嗎？");

          if (!confirmed) return;

          try {
            await deleteSettingImage(image.image_url, image.id);

            alert("圖片已刪除！");
            await loadAdminSettingItems();

          } catch (error) {
            console.error("刪除設定圖片失敗：", error);
            alert("圖片刪除失敗，請查看 Console。");
          }
        });

        imageWrapper.append(img, deleteImageButton);
        imagePreview.appendChild(imageWrapper);
      });

      itemBox.appendChild(imagePreview);
    }

    // 編輯按鈕
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "編輯";

    editButton.addEventListener("click", function() {
      editingSettingItemId = item.id;

      settingItemCategorySelect.value = categoryId;
      settingItemTitleInput.value = item.title;
      settingItemContentInput.value = item.content || "";
      settingItemSortInput.value = item.sort_order;
      settingItemPublishedInput.checked = item.published;

      settingItemImagesInput.value = "";

      document.querySelector("#save-setting-item").textContent =
        "儲存設定修改";

      settingItemMessage.textContent = "正在編輯：" + item.title;

      settingItemForm.scrollIntoView({
        behavior: "smooth"
      });
    });

    // 刪除按鈕
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "刪除";

    deleteButton.addEventListener("click", async function() {
      const confirmed = confirm(
        `確定要刪除「${item.title}」嗎？\n\n這個項目的圖片資料也會一起刪除。`
      );

      if (!confirmed) return;

      try {
        // 先取得圖片網址
        const { data: images, error: imageError } = await supabaseClient
          .from("setting_images")
          .select("id, image_url")
          .eq("item_id", item.id);

        if (imageError) throw imageError;


        // 刪除設定項目，圖片紀錄會由資料庫連動刪除
        const { error: deleteError } = await supabaseClient
          .from("setting_items")
          .delete()
          .eq("id", item.id);

        if (deleteError) throw deleteError;

        // 刪除 Storage 圖片
        const imagePaths = (images || [])
          .map(image => {
            const marker =
              "/storage/v1/object/public/setting-images/";

            const position = image.image_url.indexOf(marker);

            return position === -1
              ? null
              : decodeURIComponent(
                  image.image_url.slice(position + marker.length)
                );
          })
          .filter(Boolean);

        if (imagePaths.length > 0) {
          const { error: storageError } = await supabaseClient
            .storage
            .from("setting-images")
            .remove(imagePaths);

          if (storageError) {
            console.error("設定圖片刪除失敗：", storageError);
            alert("設定項目已刪除，但部分圖片未能刪除。");
          }
        }

        settingItemMessage.textContent = "設定項目已刪除！";
        await loadAdminSettingItems();

      } catch (error) {
        console.error("刪除設定項目失敗：", error);
        alert("刪除失敗，請查看 Console。");
      }
    });

    itemBox.append(title, content, status, editButton, deleteButton);
    adminSettingItemList.appendChild(itemBox);
  }
}


// 切換分類時，重新讀取項目
settingItemCategorySelect.addEventListener("change", function() {
  editingSettingItemId = null;

  // 清空其他欄位，但保留剛選擇的分類
  settingItemTitleInput.value = "";
  settingItemContentInput.value = "";
  settingItemImagesInput.value = "";
  settingItemSortInput.value = "0";
  settingItemPublishedInput.checked = true;

  document.querySelector("#save-setting-item").textContent =
    "＋ 新增設定項目";

  settingItemMessage.textContent = "";

  loadAdminSettingItems();
});


// 新增或編輯設定項目
settingItemForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  const categoryId = settingItemCategorySelect.value;
  const title = settingItemTitleInput.value.trim();

  if (!categoryId) {
    alert("請選擇設定分類！");
    return;
  }

  if (!title) {
    alert("請輸入設定項目標題！");
    return;
  }

  settingItemMessage.textContent = "正在儲存設定……";

  try {
    // 先儲存設定項目資料
    const itemData = {
      category_id: categoryId,
      title: title,
      content: settingItemContentInput.value.trim(),
      sort_order: Number(settingItemSortInput.value) || 0,
      published: settingItemPublishedInput.checked,
      updated_at: new Date().toISOString()
    };

    let itemId = editingSettingItemId;

    if (editingSettingItemId) {
      const { error } = await supabaseClient
        .from("setting_items")
        .update(itemData)
        .eq("id", editingSettingItemId);

      if (error) throw error;

    } else {
      const { data, error } = await supabaseClient
        .from("setting_items")
        .insert({
          ...itemData,
          published: settingItemPublishedInput.checked
        })
        .select("id")
        .single();

      if (error) throw error;

      itemId = data.id;
    }

    // 上傳新選擇的圖片
    const imageFiles = Array.from(settingItemImagesInput.files);

    if (imageFiles.length > 0) {
      const imageUrls = await uploadSettingImages(imageFiles);

      const imageRecords = imageUrls.map((url, index) => ({
        item_id: itemId,
        image_url: url,
        caption: "",
        sort_order: index
      }));

      const { error: imageSaveError } = await supabaseClient
        .from("setting_images")
        .insert(imageRecords);

      if (imageSaveError) throw imageSaveError;
    }

    settingItemMessage.textContent = editingSettingItemId
      ? "設定項目修改成功！"
      : "設定項目新增成功！";

    editingSettingItemId = null;
    settingItemForm.reset();

    document.querySelector("#save-setting-item").textContent =
      "＋ 新增設定項目";

    await loadAdminSettingItems();

  } catch (error) {
    console.error("儲存設定項目失敗：", error);
    settingItemMessage.textContent =
      "儲存失敗，請查看 Console。";
  }
});

checkLoginStatus();
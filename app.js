
// 載入已儲存的背景
// 載入已儲存的背景
const savedBackgroundImage = localStorage.getItem("siteBackgroundImage");
const savedBackgroundColor = localStorage.getItem("siteBackgroundColor");

if (savedBackgroundImage) {
  document.body.style.setProperty(
    "--site-background-image",
    `url("${savedBackgroundImage}")`
  );
} else if (savedBackgroundColor) {
  document.body.style.backgroundColor = savedBackgroundColor;
}

// 選擇背景顏色
const colorButtons = document.querySelectorAll(".color-btn");

colorButtons.forEach(function(button) {
  button.addEventListener("click", function() {
    const color = button.dataset.color;

    document.body.style.backgroundColor = color;
    document.body.style.backgroundImage = "none";

    // 儲存背景顏色
    localStorage.setItem("siteBackgroundColor", color);
    localStorage.removeItem("siteBackgroundImage");
  });
});


// 上傳背景圖片
const uploadInput = document.querySelector("#background-upload");

if (uploadInput) {
  uploadInput.addEventListener("change", function() {
  const file = uploadInput.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("請選擇圖片檔案！");
    return;
  }

  const reader = new FileReader();

  reader.onload = function() {
    const imageUrl = reader.result;
    console.log("圖片讀取完成", imageUrl.length);

    try {
      localStorage.setItem("siteBackgroundImage", imageUrl);
      console.log("儲存成功");
    } catch (error) {
      console.error("儲存失敗", error);
    }

    // 將圖片設定為獨立背景層
    document.body.style.setProperty(
      "--site-background-image",
      `url("${imageUrl}")`
    );

    // 儲存背景圖片
    localStorage.removeItem("siteBackgroundColor");
  };

  reader.readAsDataURL(file);
});}


// 恢復預設背景
const resetButton = document.querySelector("#reset-background");

if (resetButton) {
  resetButton.addEventListener("click", function() {
    document.body.style.backgroundColor = "#f4f0e9";

    // 清除背景圖片設定
    document.body.style.removeProperty("--site-background-image");

    // 清除已儲存的背景
    localStorage.removeItem("siteBackgroundColor");
    localStorage.removeItem("siteBackgroundImage");
  });
}


// 讀取兩人紀念日資料
async function loadAnniversary() {
  const { data, error } = await supabaseClient
    .from("site_settings")
    .select("avatar_left_url, avatar_right_url, anniversary_mode, anniversary_start_date, anniversary_end_date")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("讀取紀念日設定失敗：", error);
    return;
  }

  // 顯示三月與琴音的頭像
  const leftAvatar = document.querySelector("#avatar-left-display");
  const rightAvatar = document.querySelector("#avatar-right-display");

  if (leftAvatar && data.avatar_left_url) {
    leftAvatar.src = data.avatar_left_url;
  }

  if (rightAvatar && data.avatar_right_url) {
    rightAvatar.src = data.avatar_right_url;
  }

  // 取得日期設定
  const startValue = data.anniversary_start_date;
  const endValue = data.anniversary_end_date;
  const mode = data.anniversary_mode;

  if (!startValue) {
    console.warn("尚未設定紀念日開始日期。");
    return;
  }

  // 將日期轉換成當地日期，避免時區造成天數偏差
  function parseDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }

  const startDate = parseDate(startValue);

  let endDate;

  if (mode === "today") {
    const today = new Date();
    endDate = new Date(Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    ));
  } else {
    if (!endValue) {
      console.warn("尚未設定結束日期。");
      return;
    }

    endDate = parseDate(endValue);
  }

  if (startDate > endDate) {
    console.error("開始日期不能晚於結束日期。");
    return;
  }

  const days = Math.round(
    (endDate - startDate) / (24 * 60 * 60 * 1000)
  )+1;

  // 只顯示天數，不顯示日期說明
    const dayCount = document.querySelector("#day-count");

    if (dayCount) {
      dayCount.textContent = days.toLocaleString("en-US");
    }

    // 依照計算模式顯示標題
    const dayLabel = document.querySelector("#day-label");

    if (dayLabel) {
      dayLabel.textContent = mode === "today"
        ? "一起走過的"
        : "相隔日數";
}

  const dayResult = document.querySelector("#day-result");

  if (dayResult) {
    dayResult.textContent = "";
  }
}
loadAnniversary();

// 進站警語視窗
const warningModal = document.getElementById("warning-modal");
const warningConfirm = document.getElementById("warning-confirm");

if (warningModal && warningConfirm) {
  // 檢查這次瀏覽是否已經確認過
  if (sessionStorage.getItem("warningConfirmed") === "true") {
    warningModal.style.display = "none";
  }

  // 按下確認後關閉警語
  warningConfirm.addEventListener("click", function () {
    sessionStorage.setItem("warningConfirmed", "true");
    warningModal.style.display = "none";
  });
}
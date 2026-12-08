import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";

const editorElement = document.querySelector("#article-rich-editor");

window.articleEditor = new Editor({
  element: editorElement,

  extensions: [
  StarterKit.configure({
    gapcursor: false,
    dropcursor: false
  }),

  Image.configure({
    resize: {
      enabled: true,
      directions: ["top", "bottom", "left", "right"],
      minWidth: 50,
      minHeight: 50,
      alwaysPreserveAspectRatio: true
    }
  })
],

content: "<p>在這裡開始編輯文章……</p>",

onUpdate({ editor }) {
  const contentInput = document.querySelector("#article-content");

  if (contentInput) {
    contentInput.value = editor.getHTML();
  }
}
});

console.log("TipTap 文章編輯器載入成功！", window.articleEditor);


// 取得圖片按鈕與檔案選擇欄位
const insertImageButton = document.querySelector("#insert-article-image");
const imageFileInput = document.querySelector("#rich-editor-image-input");

// 點擊按鈕，開啟電腦檔案選擇視窗
insertImageButton.addEventListener("click", function() {
  imageFileInput.click();
});

// 選擇圖片後，上傳至 Supabase
imageFileInput.addEventListener("change", async function() {
  const file = imageFileInput.files[0];

  if (!file) return;

  insertImageButton.disabled = true;
  insertImageButton.textContent = "圖片上傳中……";

  try {
    const fileName =
      Date.now() + "-" +
      file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const { data, error } = await supabaseClient
      .storage
      .from("article-images")
      .upload(fileName, file);

    if (error) throw error;

    const { data: urlData } = supabaseClient
      .storage
      .from("article-images")
      .getPublicUrl(data.path);

    // 將圖片插入文章編輯區
    window.articleEditor.chain()
      .focus()
      .setImage({ src: urlData.publicUrl })
      .run();

    console.log("圖片上傳並插入成功！");

  } catch (error) {
    console.error("圖片上傳失敗：", error);
    alert("圖片上傳失敗，請稍後再試。");

  } finally {
    insertImageButton.disabled = false;
    insertImageButton.textContent = "＋ 插入圖片";
    imageFileInput.value = "";
  }
});

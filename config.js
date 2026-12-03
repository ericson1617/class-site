/* 班級網站 設定檔
   classes：有開通網站的班級。api 是該班 Google Apps Script「網頁應用程式」網址（https://script.google.com/macros/s/……/exec）。
   api 可以先留空：導師在「導師後台」貼上自己的網址也能用，後台產生的學生網址會自動帶上。
   teacher / avatar / banner：班級頁頂端顯示的導師名字、頭像與橫幅。 */
window.CLASS_CONFIG = {
  classes: {
    "705": { api: "", teacher: "徐教授", avatar: "assets/avatar.jpg", banner: "assets/banner.jpg" }
  }
};

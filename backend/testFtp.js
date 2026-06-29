const path = require("path");
const { uploadFile } = require("./services/ftpService");

(async () => {

  const filePath =
    path.join(
      __dirname,
      "uploads",
      "test.txt"
    );

  await uploadFile(
    filePath,
    "test.txt"
  );

})();
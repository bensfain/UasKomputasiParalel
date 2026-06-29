const ftp = require("basic-ftp");

async function uploadFile(
  localPath,
  remotePath
) {
  const client = new ftp.Client();

  client.ftp.verbose = true;

  try {

    await client.access({
      host: "localhost",
      port: 21,
      user: "colorsync",
      password: "colorsync123",
      secure: false,
    });

    console.log(
      "FTP Connected"
    );

    await client.uploadFrom(
      localPath,
      remotePath
    );

    console.log(
      "Upload Success"
    );

  } catch (err) {

    console.error(
      "FTP Error:",
      err
    );

  } finally {

    client.close();

  }
}

module.exports = {
  uploadFile,
};
const express = require("express");
const fs = require("fs");
const path = require("path");

const { uploadFile } =
  require("../services/ftpService");

const router = express.Router();

router.post(
  "/save-room",
  async (req, res) => {

    try {

      const {roomId, image} = req.body;

      const base64Data = image.replace(/^data:image\/png;base64,/, "");

      const localFile =
        path.join(__dirname, `../temp/${roomId}.png`);

      fs.writeFileSync(localFile, base64Data, "base64");

      console.log("ROOM ID:", roomId);

      await uploadFile(localFile, `${roomId}.png`);

      fs.unlinkSync(localFile);

      res.json({success: true});

    } catch (err) {

      console.error(err);

      res.status(500).json({ success: false});

    }

  }
);

module.exports = router;
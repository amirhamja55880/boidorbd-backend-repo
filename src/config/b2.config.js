const { S3Client } = require("@aws-sdk/client-s3");
require("dotenv").config();

const b2Client = new S3Client({
  endpoint: `https://${process.env.B2_ENDPOINT}`,
  region: process.env.B2_REGION || "us-west-004",
  credentials: {
    accessKeyId: process.env.B2_ACCOUNT_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
  },
});

module.exports = b2Client;

/** B.10: object storage, small base64 uploads kept in Postgres. */
export const uploadTypeDefs = `
  # B.10: object storage for images and imports (small base64 objects in Postgres)
  type Upload {
    key: ID!
    "data: URL of the stored content"
    url: String!
    contentType: String!
    "decoded size in bytes"
    size: Int!
  }
  input UploadInput {
    contentType: String!
    dataBase64: String!
  }
  extend type Mutation {
    uploadFile(input: UploadInput!): Upload!
  }
  extend type Query {
    upload(key: ID!): Upload!
  }
`

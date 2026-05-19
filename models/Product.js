const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  product_name: { type: String, required: true },
  description: String,
  price: Number,
  category: String,
  image: String,
  image_id: String,
  is_deleted: Boolean,
  rating: { type: Number, default: 0, min: 0, max: 5 }
}, { collection: "products", timestamps: true }); 
//So MongoDB will store documents in a collection named

module.exports = mongoose.model("Product", ProductSchema);
const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { cloudinary } = require('../utils/cloudinary');
const uploader = require('../utils/multer');
const { validate_user } = require('../middleware/auth');

// Get all products
router.get('/fetch-products', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    return res.status(200).send({ status: 'ok', msg: 'success', data: products });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).send({ status: 'error', msg: 'Product not found' });
    }
    return res.status(200).send({ status: 'ok', msg: 'success', data: product });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// Create new product with image upload
router.post('/create-product', validate_user, uploader.single('image'), async (req, res) => {
  const { category, product_name, description, price, rating } = req.body;

  if (!category || !product_name || !description || !price) {
    return res.status(400).send({ status: 'error', msg: 'required fields must be filled' });
  }

  // Check if image was uploaded
  if (!req.file) {
    return res.status(400).send({ status: 'error', msg: 'product image is required' });
  }

  try {
    // 1. Upload image to cloudinary
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'products',
    });

    // 2. Create product in database
    const product = await Product.create({
      product_name,
      description,
      category,
      price,
      rating,
      image: result.secure_url, // Save the Cloudinary URL
      image_id: result.public_id // Save the Cloudinary ID for later deletion
    });

    return res.status(201).send({ status: 'ok', msg: 'success', data: product });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// Update product (Note: You might want to handle image updates separately or here)
router.put('/:id', validate_user, uploader.single('image'), async (req, res) => {
  try {
    let updateData = { ...req.body };

    // Map name to product_name if present
    if (updateData.name) {
      updateData.product_name = updateData.name;
      delete updateData.name;
    }

    // If a new image is uploaded
    if (req.file) {
      // 1. Upload new image to cloudinary
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'products',
      });

      updateData.image = result.secure_url;
      updateData.image_id = result.public_id;
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    if (!product) {
      return res.status(404).send({ status: 'error', msg: 'Product not found' });
    }
    return res.status(200).send({ status: 'ok', msg: 'success', data: product });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

// Delete product (Note: You should also delete the image from Cloudinary here)
router.delete('/:id', validate_user, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).send({ status: 'error', msg: 'Product not found' });
    }

    // Delete image from Cloudinary if it exists
    if (product.image_id) {
      await cloudinary.uploader.destroy(product.image_id);
    }

    await Product.findByIdAndDelete(req.params.id);
    return res.status(200).send({ status: 'ok', msg: 'success' });
  } catch (e) {
    console.error(e);
    return res.status(500).send({ status: 'error', msg: 'some error occurred', error: e.message });
  }
});

module.exports = router;

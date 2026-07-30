const mongoose = require('mongoose');
const env = require('./config/env');
const { initAuth, getAuth } = require('./lib/auth');
const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');

const seed = async () => {
  try {
    await mongoose.connect(env.mongoUri);
    console.log('MongoDB connected');

    // Initialize better-auth
    initAuth();
    const auth = getAuth();
    console.log('Better Auth initialized');

    // Seed admin via better-auth
    const adminEmail = 'admin@aquaticbogura.com';
    const adminExists = await User.findOne({ email: adminEmail });
    if (!adminExists) {
      try {
        await auth.api.signUpEmail({
          body: {
            name: 'Admin',
            email: adminEmail,
            password: 'admin123',
            phone: '01700000000',
            role: 'admin',
          },
        });

        // databaseHooks creates basic user; update role to admin
        const adminUser = await User.findOne({ email: adminEmail });
        if (adminUser) {
          adminUser.role = 'admin';
          await adminUser.save();
        }

        console.log('Admin seeded: admin@aquaticbogura.com / admin123');
      } catch (err) {
        // If user already exists in better-auth but not in our collection
        console.log('Admin may already exist (skipping):', err.message.substring(0, 100));
      }
    } else {
      console.log('Admin already exists');
    }

    // Seed categories
    const categories = [
      { name: 'Fish Food', slug: 'fish-food', sortOrder: 1 },
      { name: 'Aquarium Filters', slug: 'aquarium-filters', sortOrder: 2 },
      { name: 'Water Conditioners', slug: 'water-conditioners', sortOrder: 3 },
      { name: 'Fish Vitamins', slug: 'fish-vitamins', sortOrder: 4 },
      { name: 'Tanks & Aquariums', slug: 'tanks-aquariums', sortOrder: 5 },
      { name: 'Decorations', slug: 'decorations', sortOrder: 6 },
      { name: 'Accessories', slug: 'accessories', sortOrder: 7 },
    ];

    for (const cat of categories) {
      await Category.findOneAndUpdate(
        { slug: cat.slug },
        { $setOnInsert: cat },
        { upsert: true }
      );
    }
    console.log(`${categories.length} categories seeded`);

    console.log('\nSeed complete!');
    console.log('Login: admin@aquaticbogura.com / admin123');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seed();

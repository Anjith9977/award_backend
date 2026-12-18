const bcrypt = require('bcryptjs');
const users = require('../Model/userModel');
const awards = require('../Model/awardModel');

const SAMPLE_AWARDS = [
  {
    title: 'Young Innovator Award',
    description:
      'Recognizes emerging creators and students building practical ideas in science, software, or community projects.',
    eligibilityCriteria: 'Open to ages 8-25 with an original project or community initiative.',
    categoryGroup: 'Innovation',
    isActive: true,
  },
  {
    title: 'Community Impact Leader',
    description:
      'Honors individuals leading measurable social, educational, or environmental programs at the local level.',
    eligibilityCriteria: 'Minimum 1 year of documented community service or volunteer leadership.',
    categoryGroup: 'Leadership',
    isActive: true,
  },
  {
    title: 'Digital Excellence Award',
    description:
      'Celebrates professionals creating reliable web, mobile, or open-source tools that improve everyday workflows.',
    eligibilityCriteria: 'Open to individual contributors with publicly verifiable work.',
    categoryGroup: 'Technology',
    isActive: true,
  },
  {
    title: 'Creative Arts & Culture Honor',
    description:
      'Highlights artists, writers, and performers preserving heritage or introducing original creative expression.',
    eligibilityCriteria: 'Must include a portfolio or social profile showcasing original works.',
    categoryGroup: 'Arts',
    isActive: true,
  },
  {
    title: 'Emerging Entrepreneur Award',
    description:
      'Acknowledges founders of early-stage small businesses demonstrating steady growth and ethical practices.',
    eligibilityCriteria: 'Registered or active small venture operating for at least 6 months.',
    categoryGroup: 'Business',
    isActive: true,
  },
];

/**
 * Seed fictional sample awards and a default admin account if they do not exist.
 */
const seedInitialData = async () => {
  const awardCount = await awards.countDocuments();
  if (awardCount === 0) {
    await awards.insertMany(SAMPLE_AWARDS);
    console.log('Seeded sample OCAI Awards 2026 categories');
  }

  const adminEmail = 'admin@ocaiawards.com';
  const existingAdmin = await users.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash('Admin@123', 10);
    await users.create({
      name: 'OCAI Admin',
      email: adminEmail,
      password: hashedPassword,
      role: 'admin',
    });
    console.log('Seeded default admin account: admin@ocaiawards.com');
  }
};

module.exports = seedInitialData;

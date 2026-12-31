require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const mongoose = require('mongoose')
const Admin = require('../models/admin.model')

async function main() {
    const [name, email, password, role = 'superadmin'] = process.argv.slice(2)
    if (!name || !email || !password) {
        console.error('Usage: node scripts/provision-admin.js "Name" "email" "password" [admin|superadmin] (default: superadmin)')
        process.exit(1)
    }
    if (password.length < 8) throw new Error('Password must be at least 8 characters')
    await mongoose.connect(process.env.DB_CONNECT)
    const exists = await Admin.findOne({ email: email.toLowerCase() })
    if (exists) throw new Error('An admin with that email already exists')
    const hashedPassword = await Admin.hashPassword(password)
    await Admin.create({ name, email: email.toLowerCase(), password: hashedPassword, role })
    console.log('Admin provisioned')
    await mongoose.disconnect()
}

main().catch(async (error) => {
    console.error(error.message)
    await mongoose.disconnect().catch(() => {})
    process.exit(1)
})

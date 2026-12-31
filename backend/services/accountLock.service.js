const crypto = require('crypto')

async function acquireAccountLock(model, id, extraFilter = {}) {
    const now = new Date()
    const token = crypto.randomUUID()
    const record = await model.findOneAndUpdate({
        _id: id,
        deletedAt: { $exists: false },
        ...extraFilter,
        $or: [
            { activityLockExpiresAt: { $exists: false } },
            { activityLockExpiresAt: { $lte: now } }
        ]
    }, {
        $set: {
            activityLockToken: token,
            activityLockExpiresAt: new Date(now.getTime() + 120000)
        }
    }, { returnDocument: 'after' })

    return record ? token : null
}

async function releaseAccountLock(model, id, token) {
    await model.updateOne({ _id: id, activityLockToken: token }, {
        $unset: { activityLockToken: 1, activityLockExpiresAt: 1 }
    })
}

module.exports = { acquireAccountLock, releaseAccountLock }

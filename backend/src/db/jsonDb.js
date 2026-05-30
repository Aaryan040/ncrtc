const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Simple filter matcher supporting direct matches and basic MongoDB operators ($in, $ne)
function matches(doc, filter) {
  if (!filter || Object.keys(filter).length === 0) return true;
  
  for (const key in filter) {
    const condition = filter[key];
    const docValue = doc[key];

    if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
      // Support basic MongoDB operators
      if ('$in' in condition) {
        if (!Array.isArray(condition.$in) || !condition.$in.includes(docValue)) {
          return false;
        }
      } else if ('$ne' in condition) {
        if (docValue === condition.$ne) {
          return false;
        }
      } else if ('$nin' in condition) {
        if (Array.isArray(condition.$nin) && condition.$nin.includes(docValue)) {
          return false;
        }
      }
    } else {
      // Direct comparison
      if (docValue !== condition) return false;
    }
  }
  return true;
}

// Generate simple unique IDs
function generateId() {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

class JsonCollection {
  constructor(name) {
    this.name = name;
    this.filePath = path.join(DATA_DIR, `${name}.json`);
    this.data = [];
    this.load();
  }

  load() {
    if (fs.existsSync(this.filePath)) {
      try {
        const fileContent = fs.readFileSync(this.filePath, 'utf8');
        this.data = JSON.parse(fileContent || '[]');
      } catch (err) {
        console.error(`Error reading database file ${this.filePath}:`, err);
        this.data = [];
      }
    } else {
      this.data = [];
      this.saveSync();
    }
  }

  saveSync() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error(`Error writing database file ${this.filePath}:`, err);
    }
  }

  // API mimicking Mongoose
  async find(filter = {}) {
    this.load(); // Refresh from disk in case another process/loop wrote to it
    const filtered = this.data.filter(doc => matches(doc, filter));
    return JSON.parse(JSON.stringify(filtered)); // Return clones
  }

  async findOne(filter = {}) {
    this.load();
    const doc = this.data.find(doc => matches(doc, filter));
    return doc ? JSON.parse(JSON.stringify(doc)) : null;
  }

  async findById(id) {
    return this.findOne({ _id: id });
  }

  async create(doc) {
    this.load();
    const newDoc = {
      _id: generateId(),
      ...doc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.data.push(newDoc);
    this.saveSync();
    return JSON.parse(JSON.stringify(newDoc));
  }

  async insertMany(docs) {
    this.load();
    const createdDocs = docs.map(doc => ({
      _id: generateId(),
      ...doc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));
    this.data.push(...createdDocs);
    this.saveSync();
    return JSON.parse(JSON.stringify(createdDocs));
  }

  async updateOne(filter, update) {
    this.load();
    const index = this.data.findIndex(doc => matches(doc, filter));
    if (index === -1) return { matchedCount: 0, modifiedCount: 0 };

    const doc = this.data[index];
    const updateOps = update || {};

    // Support standard $set and $push operators
    if (updateOps.$set) {
      Object.assign(doc, updateOps.$set);
    } else if (!updateOps.$push) {
      // Direct update merge if no operators are specified
      Object.assign(doc, updateOps);
    }

    if (updateOps.$push) {
      for (const field in updateOps.$push) {
        if (!Array.isArray(doc[field])) {
          doc[field] = [];
        }
        doc[field].push(updateOps.$push[field]);
      }
    }

    doc.updatedAt = new Date().toISOString();
    this.data[index] = doc;
    this.saveSync();

    return { matchedCount: 1, modifiedCount: 1, upsertedId: null };
  }

  async findByIdAndUpdate(id, update, options = { new: true }) {
    this.load();
    const index = this.data.findIndex(doc => doc._id === id);
    if (index === -1) return null;

    const doc = this.data[index];
    const updateOps = update || {};

    if (updateOps.$set) {
      Object.assign(doc, updateOps.$set);
    } else if (updateOps.$push) {
      for (const field in updateOps.$push) {
        if (!Array.isArray(doc[field])) {
          doc[field] = [];
        }
        doc[field].push(updateOps.$push[field]);
      }
    } else {
      Object.assign(doc, updateOps);
    }

    doc.updatedAt = new Date().toISOString();
    this.data[index] = doc;
    this.saveSync();

    return JSON.parse(JSON.stringify(doc));
  }

  async deleteOne(filter) {
    this.load();
    const index = this.data.findIndex(doc => matches(doc, filter));
    if (index === -1) return { deletedCount: 0 };

    this.data.splice(index, 1);
    this.saveSync();
    return { deletedCount: 1 };
  }

  async deleteMany(filter = {}) {
    this.load();
    const beforeCount = this.data.length;
    this.data = this.data.filter(doc => !matches(doc, filter));
    const afterCount = this.data.length;
    this.saveSync();
    return { deletedCount: beforeCount - afterCount };
  }

  async countDocuments(filter = {}) {
    this.load();
    return this.data.filter(doc => matches(doc, filter)).length;
  }
}

// Export database collection maps
const collections = {};

function getCollection(name) {
  if (!collections[name]) {
    collections[name] = new JsonCollection(name);
  }
  return collections[name];
}

module.exports = {
  getCollection
};

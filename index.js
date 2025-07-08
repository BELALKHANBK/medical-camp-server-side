const express = require('express');
const cors = require('cors');
const client = require('./connectDB'); // MongoDB client সংযুক্ত করো
const { ObjectId } = require('mongodb');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

async function run() {
    try {
        // MongoDB connect
        await client.connect();
        const campCollection = client.db('medical').collection('camps');
        const joinedCampCollection = client.db('medical').collection('joinedCamps');

        // ➕ Add new camp
        app.post('/camps', async(req, res) => {
            try {
                const campData = req.body;
                campData.participantCount = 0; // Default participant count
                const result = await campCollection.insertOne(campData);
                res.send(result);
            } catch (error) {
                console.error('Failed to add camp:', error);
                res.status(500).send({ message: 'Failed to add camp' });
            }
        });

        // 📋 Get all camps (Available Camps page)
        app.get('/camps', async(req, res) => {
            try {
                const camps = await campCollection.find().toArray();
                res.send(camps);
            } catch (error) {
                res.status(500).send({ message: 'Failed to fetch camps' });
            }
        });

        // 🔥 Top 6 popular camps (Home page)
        app.get('/popular-camps', async(req, res) => {
            try {
                const popularCamps = await campCollection
                    .find()
                    .sort({ participantCount: -1 })
                    .limit(6)
                    .toArray();
                res.send(popularCamps);
            } catch (error) {
                res.status(500).send({ message: 'Failed to fetch popular camps' });
            }
        });

        // ℹ️ Get camp details by ID (Details page)

        app.get('/camps/:id', async(req, res) => {
            try {
                const id = req.params.id;
                const camp = await campCollection.findOne({ _id: new ObjectId(id) });

                if (!camp) {
                    return res.status(404).send({ message: 'Camp not found' });
                }

                res.send(camp);
            } catch (error) {
                console.error("Error fetching camp by id:", error.message);
                res.status(500).send({ message: 'Internal Server Error' });
            }
        });


        // Join camp: insert join data and increment participantCount
        app.post('/join-camp', async(req, res) => {
            const joinData = req.body;

            const insertResult = await joinedCampCollection.insertOne(joinData);

            if (insertResult.insertedId) {
                await campCollection.updateOne({ _id: new ObjectId(joinData.campId) }, { $inc: { participantCount: 1 } });
                res.send({ insertedId: insertResult.insertedId });
            } else {
                res.status(500).send({ message: 'Failed to join camp' });
            }
        });

        // Server root
        app.get('/', (req, res) => {
            res.send('MedCamp server is running...');
        });

        // Server listen
        app.listen(port, () => {
            console.log(`Server running on port ${port}`);
        });

    } catch (error) {
        console.error('Error connecting to database:', error);
    }
}

run().catch(console.dir);
require('dotenv').config();
const stripe = require('stripe')(process.env.PAYMENT_KEY);
const admin = require("firebase-admin");
const express = require('express');
const cors = require('cors');
const client = require('./connectDB'); // MongoDB client সংযুক্ত করো
const { ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());






const serviceAccount = require("./firebase-admin-key.json");

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://medical-camp-10888-default-rtdb.firebaseio.com"
});






async function run() {
    try {
        await client.connect();
        //user role
        const db = client.db('medical');
        const usercollection = db.collection('users');
        //user role
        const campCollection = client.db('medical').collection('camps');
        const joinedCampCollection = client.db('medical').collection('joinedCamps');
        const organizerCollection = client.db('medical').collection('organizers');
        const paymentCollection = client.db('medical').collection('payments');



        //custom middlewars token
        const verifyToken = async(req, res, next) => {
            const authHeader = req.headers.authorization;
            if (!authHeader) {
                return res.status(401).send({ message: 'Unauthorized access: no authorization header' });
            }

            const token = authHeader.split(' ')[1];
            if (!token) {
                return res.status(401).send({ message: 'Unauthorized access: no token found' });
            }

            try {
                const decoded = await admin.auth().verifyIdToken(token);
                req.decoded = decoded;
                next();
            } catch (error) {
                return res.status(403).send({ message: 'Forbidden access: invalid token' });
            }
        }



        /*      const verifyToken = async(req, res, next) => {
                 const authHeader = req.headers.authorization;
                 if (!authHeader) {
                     return res.status(400).send({ message: 'unauthorization access' })
                 }
                 const token = authHeader.split(' ')[1]
                 if (token) {
                     return res.status(400).send({ message: 'unauthorization access' })
                 }
                 //verify token
                 try {
                     const decoded = await admin.auth().verifyIdToken(token)
                     req.decoded = decoded;
                     next()
                 } catch (error) {
                     return res.status(400).send({ message: 'forbidden access' })
                 }

             } */



        ////////////////////user
        app.post('/users', async(req, res) => {
                const email = req.body.email;
                const UserExpxiste = await usercollection.findOne({ email })
                    //user alrady
                if (UserExpxiste) {
                    return res.status(200).send({ message: 'User already exists', inserted: false })
                }
                const user = req.body;
                const result = await usercollection.insertOne(user)
                res.send(result)
            })
            ////////////////user





        // 📋 Get all camps (Available Camps page)
        /*    app.get('/camps', async(req, res) => {
            try {
                const camps = await campCollection.find().toArray();
                res.send(camps);
            } catch (error) {
                res.status(500).send({ message: 'Failed to fetch camps' });
            }
        });
 */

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


        //////////////////////////////

        app.get('/camps', async(req, res) => {
                try {
                    const userEmail = req.query.email;

                    const query = userEmail ? { created_user: userEmail } : {};
                    const option = {
                        sort: { createdAt: -1 }
                    };
                    const camps = await campCollection.find(query, option).toArray();
                    res.send(camps)
                } catch (error) {
                    console.log('error fetching camps', error)
                }

            })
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

        // ℹGet camp details by ID (Details page)


        app.get('/camps/:id', async(req, res) => {
            try {
                const id = req.params.id;
                const camp = await campCollection.findOne({ _id: new ObjectId(id) })
                if (!camp) {
                    return res.status(400).send({ message: 'camp not found' })
                }
                res.send(camp)
            } catch (error) {
                console.log(error)
            }
        })




        // Join camp: insert join data and increment participantCount
        app.post('/join-camp', verifyToken, async(req, res) => {
            try {
                const joinData = req.body;

                if (!joinData.campId || !joinData.participantName || !joinData.participantEmail) {
                    return res.status(400).send({ message: "Missing required fields in join data" });
                }

                const insertResult = await joinedCampCollection.insertOne(joinData);

                if (insertResult.insertedId) {
                    await campCollection.updateOne({ _id: new ObjectId(joinData.campId) }, { $inc: { participantCount: 1 } });
                    res.send({ insertedId: insertResult.insertedId });
                } else {
                    res.status(500).send({ message: 'Failed to join camp' });
                }
            } catch (error) {
                console.error('Error joining camp:', error);
                res.status(500).send({ message: 'Server error on joining camp' });
            }
        });


        ///////////////////////////////////////////////////
        app.post('/organizers', async(req, res) => {
            try {
                const data = req.body;
                const result = await organizerCollection.insertOne(data);
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: "Failed to create organizer" });
            }
        });


        ////organizer setup
        app.get('/organizer-profile', async(req, res) => {
            try {
                const email = req.query.email;
                if (!email) return res.status(400).send({ message: "Email is required" });

                const organizer = await organizerCollection.findOne({ email });
                if (!organizer) return res.status(404).send({ message: "Organizer not found" });

                res.send(organizer);
            } catch (error) {
                console.error('Failed to fetch organizer profile:', error);
                res.status(500).send({ message: 'Internal server error' });
            }
        });

        ////organizer id
        app.put('/organizer-profile/:id', async(req, res) => {
            try {
                const id = req.params.id;
                const updateData = {...req.body };

                delete updateData._id; // ✅ _id মুছে ফেলো update object থেকে

                const result = await organizerCollection.updateOne({ _id: new ObjectId(id) }, { $set: updateData });

                if (result.matchedCount === 0) {
                    return res.status(404).send({ message: "Organizer not found" });
                }

                res.send({ message: "Profile updated successfully", modifiedCount: result.modifiedCount });
            } catch (error) {
                console.error('Failed to update organizer profile:', error);
                res.status(500).send({ message: 'Internal server error' });
            }
        });



        ///////////////////////
        // DELETE camp
        // DELETE camp
        app.delete('/delete-camp/:id', async(req, res) => {
            try {
                const id = req.params.id;
                const result = await campCollection.deleteOne({ _id: new ObjectId(id) });
                if (result.deletedCount === 0) {
                    return res.status(404).send({ message: "Camp not found" });
                }
                res.send({ message: "Camp deleted successfully" });
            } catch (error) {
                console.error('Failed to delete camp:', error);
                res.status(500).send({ message: "Failed to delete camp" });
            }
        });

        // PUT update camp
        app.put('/update-camp/:id', async(req, res) => {
            try {
                const id = req.params.id;
                const updateData = req.body;
                const result = await campCollection.updateOne({ _id: new ObjectId(id) }, { $set: updateData });
                if (result.matchedCount === 0) {
                    return res.status(404).send({ message: 'Camp not found' });
                }
                res.send({ message: 'Camp updated successfully', modifiedCount: result.modifiedCount });
            } catch (error) {
                console.error('Failed to update camp:', error);
                res.status(500).send({ message: 'Internal server error' });
            }
        });


        ////////////💞💞💞💞💞💞paymente api💞💞💞💞💞💞💞💞/////////////////////



        app.get('/payments', verifyToken, async(req, res) => {
            //console.log('token is payment', req.headers)
            try {
                const userEmail = req.query.email;
                console.log('decocded', req.email)
                if (req.decoded.email !== userEmail) {
                    return res.status(400).send({ message: 'forbidden access' })
                }
                const query = userEmail ? { email: userEmail } : {};
                const options = { sort: { paid_at: -1 } };

                // এখানে campCollection নয়, paymentCollection হতে হবে
                const payments = await paymentCollection.find(query, options).toArray();

                res.send(payments);
            } catch (error) {
                console.error('Error fetching payment history:', error);
                res.status(500).send({ message: 'Failed to get payments' });
            }
        });


        // POST: Record payment and update parcel status
        app.post('/payments', async(req, res) => {
            try {
                const { campId, email, amount, paymentMethod, transactionId } = req.body;

                // 1. Update parcel's payment_status
                const updateResult = await campCollection.updateOne({ _id: new ObjectId(campId) }, {
                    $set: {
                        payment_status: 'paid'
                    }
                });

                if (updateResult.modifiedCount === 0) {
                    return res.status(404).send({ message: 'Parcel not found or already paid' });
                }

                // 2. Insert payment record
                const paymentDoc = {
                    campId,
                    email,
                    amount,
                    paymentMethod,
                    transactionId,
                    paid_at_string: new Date().toISOString(),
                    paid_at: new Date(),
                };

                const paymentResult = await paymentCollection.insertOne(paymentDoc);

                res.status(201).send({
                    message: 'Payment recorded and parcel marked as paid',
                    insertedId: paymentResult.insertedId,
                });

            } catch (error) {
                console.error('Payment processing failed:', error);
                res.status(500).send({ message: 'Failed to record payment' });
            }
        });



        app.post('/create-payment-intent', async(req, res) => {
            const amountInCents = req.body.amountInCents
            try {
                const paymentIntent = await stripe.paymentIntents.create({
                    amount: amountInCents, // Amount in cents
                    currency: 'usd',
                    payment_method_types: ['card'],
                });

                res.json({ clientSecret: paymentIntent.client_secret });
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });




        ////////////💞💞💞💞💞💞paymente api💞💞💞💞💞💞💞💞/////////////////////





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
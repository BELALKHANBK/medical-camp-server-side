require('dotenv').config();
const stripe = require('stripe')(process.env.PAYMENT_KEY);

const express = require('express');
const cors = require('cors');
const client = require('./connectDB'); // MongoDB client সংযুক্ত করো
const { ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

async function run() {
    try {
        await client.connect();
        const campCollection = client.db('medical').collection('camps');
        const joinedCampCollection = client.db('medical').collection('joinedCamps');
        const organizerCollection = client.db('medical').collection('organizers');
        const paymentCollection = client.db('medical').collection('payments');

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

        ////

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


        /*   app.delete('/camps/:id', async(req, res) => {
              try {
                  const id = req.params.id;
                  const result = await campCollection.deleteOne({ _id: new ObjectId(id) });

                  res.send(result)
              } catch (error) {
                  console.log(error)
              }
          }) */

        // Join camp: insert join data and increment participantCount
        app.post('/join-camp', async(req, res) => {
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
            ////////////💞💞💞💞💞💞paymente api💞💞💞💞💞💞💞💞/////////////////////

        app.post('/create-payment-intent', async(req, res) => {
            const amountSen = req.body.amountInCents
            try {

                const paymentIntent = await stripe.paymentIntents.create({
                    amount: amountSen,
                    currency: 'usd',
                    payment_method_types: ['card'] // ✅ plural: types
                });


                res.json({ clientSecret: paymentIntent.client_secret });
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });




        app.get('/payments', async(req, res) => {
            try {
                const userEmail = req.query.email;

                const query = userEmail ? { email: userEmail } : {};
                const options = { sort: { paid_at: -1 } }; // Latest first

                const payments = await paymentsCollection.find(query, options).toArray();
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


        /*   app.post('/payments', async(req, res) => {
              try {
                  const { email, amount, transactionId, campId, payment_status, date, paymentMethod } = req.body;

                  // ✅ joinedCamp এ update
                  const updateRes = await joinedCampCollection.updateOne({ campId: campId, participantEmail: email }, { $set: { payment_status: 'Paid' } });

                  if (updateRes.modifiedCount === 0) {
                      return res.status(400).send({ message: 'Joined camp not found for update' });
                  }

                  // ✅ payments collection এ insert
                  const paymentDoc = {
                      email,
                      amount,
                      transactionId,
                      campId,
                      paymentMethod,
                      date,
                      payment_status,
                      createdAt: new Date()
                  };

                  const result = await paymentCollection.insertOne(paymentDoc);

                  res.send({ success: true, insertedId: result.insertedId });

              } catch (error) {
                  console.error('❌ Failed to save payment:', error);
                  res.status(500).send({ message: 'Internal server error' });
              }
          });




          /////////////////////////////////////////////////////////////
          app.get('/payments/user', async(req, res) => {
              const email = req.query.email;
              if (!email) return res.status(400).send({ message: 'Email is required' });

              try {
                  const payments = await paymentCollection
                      .find({ email })
                      .sort({ createdAt: -1 }) // Descending
                      .toArray();

                  res.send(payments);
              } catch (error) {
                  res.status(500).send({ message: 'Failed to fetch payment history' });
              }
          }); */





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
require('dotenv').config();
const stripe = require('stripe')(process.env.PAYMENT_KEY);
const admin = require("firebase-admin");
const express = require('express');
const cors = require('cors');
const client = require('./connectDB');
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
        const joinedCampCollection = client.db('medical').collection('joine');
        const organizerCollection = client.db('medical').collection('organizers');
        const paymentCollection = client.db('medical').collection('payments');
        const feedbackCollection = client.db('medical').collection('feedbacks');



        // Middleware: Role Based Authorization

        ///////////////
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










        const verifyRole = (roles) => async(req, res, next) => {
            try {
                const email = req.decoded.email;
                const user = await usercollection.findOne({ email });
                if (!user) return res.status(404).send({ message: 'User not found' });

                if (!roles.includes(user.role)) {
                    return res.status(403).send({ message: 'Forbidden: Insufficient role' });
                }
                req.user = user; // attach user data to request
                next();
            } catch (error) {
                res.status(500).send({ message: 'Server error during role verification' });
            }
        };

        // ---------------------------
        // USERS ROUTES



        // ---------------------------

        // Register User (default role = participant)
        // ✅ Register User with role assignment
        app.post('/users', async(req, res) => {
            const email = req.body.email;

            try {
                const existingUser = await usercollection.findOne({ email });
                if (existingUser) {
                    return res.status(200).send({ message: 'User already exists', inserted: false });
                }

                const organizerEmail = 'belalkhanloverboy1234@gmail.com'; // তোমার organizer ইমেইল

                const user = {
                    ...req.body,
                    role: email.toLowerCase() === organizerEmail.toLowerCase() ? 'organizer' : 'participant',
                    created_at: new Date(),
                    last_login: new Date()

                };

                console.log("Creating user for email:", email);
                console.log("Detected role:", email.toLowerCase() === organizerEmail.toLowerCase() ? 'organizer' : 'participant');


                const result = await usercollection.insertOne(user);
                res.send(result);
            } catch (error) {
                console.error('Error creating user:', error);
                res.status(500).send({ message: 'Server error while creating user' });
            }
        });





        ////////////////
        // ✅ Get user by email (for login/register check)
        app.get('/users', async(req, res) => {
            try {
                const email = req.query.email;
                if (!email) {
                    return res.status(400).send({ message: 'Email query is required' });
                }

                const user = await usercollection.findOne({ email });
                if (!user) {
                    return res.status(404).send({ message: 'User not found' });
                }

                res.send(user);
            } catch (error) {
                console.error('Error fetching user:', error);
                res.status(500).send({ message: 'Internal server error' });
            }
        });











        // PUT route to update user role by email
        app.put('/users/role', verifyToken, verifyRole(['admin']), async(req, res) => {
            try {
                const { email, role } = req.body;

                if (!email || !role) {
                    return res.status(400).send({ message: 'Email and role are required' });
                }

                // Update role for the given email
                const result = await usercollection.updateOne({ email: email }, { $set: { role: role } });

                if (result.matchedCount === 0) {
                    return res.status(404).send({ message: 'User not found' });
                }

                res.send({ message: `User role updated to ${role}`, modifiedCount: result.modifiedCount });
            } catch (error) {
                console.error('Error updating user role:', error);
                res.status(500).send({ message: 'Server error updating user role' });
            }
        });







        app.get('/test-organizer', verifyToken, verifyRole(['organizer']), (req, res) => {
            res.send({ message: 'Welcome Organizer!', user: req.user });
        });



        /* 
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
         */







        // ➕ Add new camp
        app.post('/camps', verifyToken, verifyRole(['organizer']), async(req, res) => {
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



        // ✅ Get registered camps of one participant
        app.get('/joine/:email', async(req, res) => {
            try {
                const email = req.params.email;
                const result = await joinedCampCollection.find({ participantEmail: email }).toArray();
                res.send(result);
            } catch (error) {
                console.error('Failed to get registered camps:', error);
                res.status(500).send({ message: 'Server error while fetching registered camps' });
            }
        });

        ////////////////////////////////////

        app.get('/joine/organizer', verifyToken, verifyRole(['organizer']), async(req, res) => {
            try {
                const organizerEmail = req.query.email;

                if (!organizerEmail) {
                    return res.status(400).send({ message: 'Organizer email is required' });
                }

                if (req.decoded.email !== organizerEmail) {
                    return res.status(403).send({ message: 'Unauthorized access' });
                }

                // organizer এর ক্যাম্পগুলো বের করো
                const camps = await campCollection.find({ organizerEmail }).toArray();
                const campIds = camps.map(c => c._id.toString());

                // ঐ ক্যাম্পগুলোর রেজিস্ট্রেশনগুলো নিয়ে আসো
                const registrations = await joinedCampCollection.find({ campId: { $in: campIds } }).toArray();

                res.send(registrations);
            } catch (error) {
                console.error('Error fetching organizer registrations:', error);
                res.status(500).send({ message: 'Server error' });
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
        app.delete('/delete-camp/:id', verifyToken, verifyRole(['organizer']), async(req, res) => {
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
        app.put('/update-camp/:id', verifyToken, verifyRole(['organizer']), async(req, res) => {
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





        // ---------------------------
        // USERS ROUTES
        // ---------------------------

        // Register User (default role = participant)
        /*   app.post('/users', async(req, res) => {
            const email = req.body.email;

            try {
                const existingUser = await usercollection.findOne({ email });
                if (existingUser) {
                    return res.status(200).send({ message: 'User already exists', inserted: false });
                }

                const user = {
                    ...req.body,
                    role: 'participant' // default role
                };

                const result = await usercollection.insertOne(user);
                res.send(result);
            } catch (error) {
                res.status(500).send({ message: 'Server error while creating user' });
            }
        });

 */

        ///////////////////

        // Join camp (only participant)

        app.get('/joine', verifyToken, async(req, res) => {
            try {
                const email = req.query.email;

                if (!email) {
                    return res.status(400).send({ message: 'Email is required' });
                }

                if (req.decoded.email !== email) {
                    return res.status(403).send({ message: 'Unauthorized access' });
                }

                const result = await joinedCampCollection.find({ participantEmail: email }).toArray();
                res.send(result);
            } catch (error) {
                console.error('Error fetching joined camps:', error);
                res.status(500).send({ message: 'Server error' });
            }
        });

        // ✅ Get registered camps of one participant
        app.get('/joine/:email', async(req, res) => {
            try {
                const email = req.params.email;
                const result = await joinedCampCollection.find({ participantEmail: email }).toArray();
                res.send(result);
            } catch (error) {
                console.error('Failed to get registered camps:', error);
                res.status(500).send({ message: 'Server error while fetching registered camps' });
            }
        });


        app.post('/joine', verifyToken, async(req, res) => {
            try {
                const joinData = req.body;
                // Validate required fields
                if (!joinData.campId || !joinData.participantName || !joinData.participantEmail) {
                    return res.status(400).send({ message: "Missing required fields" });
                }
                // Validate ObjectId format
                if (!ObjectId.isValid(joinData.campId)) {
                    return res.status(400).send({ message: "Invalid campId" });
                }
                // Verify email matches token email
                if (joinData.participantEmail !== req.decoded.email) {
                    return res.status(403).send({ message: "Email mismatch" });
                }
                // Insert join data
                const insertResult = await joinedCampCollection.insertOne(joinData);
                if (insertResult.insertedId) {
                    // Increment participant count in camp
                    await campCollection.updateOne({ _id: new ObjectId(joinData.campId) }, { $inc: { participantCount: 1 } });
                    res.send({ insertedId: insertResult.insertedId });
                } else {
                    res.status(500).send({ message: "Failed to join camp" });
                }
            } catch (error) {
                console.error("Join camp error:", error.stack || error);
                res.status(500).send({ message: "Server error on joining camp" });
            }
        });




        /////////////////

        app.delete('/joine/cancel/:id', verifyToken, async(req, res) => {
            const id = req.params.id;

            try {
                const result = await joinedCampCollection.deleteOne({ _id: new ObjectId(id) });

                if (result.deletedCount === 0) {
                    return res.status(404).send({ message: 'Registration not found' });
                }

                res.send({ message: 'Registration cancelled successfully' });
            } catch (error) {
                console.error('Cancel failed:', error);
                res.status(500).send({ message: 'Failed to cancel registration' });
            }
        });

        ////////////💞💞💞💞💞💞paymente api💞💞💞💞💞💞💞💞/////////////////////



        // Middleware - verifyToken দরকার যাদের payment তথ্য দেখাবে
        app.get('/payments', verifyToken, async(req, res) => {
            try {
                const userEmail = req.query.email;
                if (!userEmail) return res.status(400).send({ message: 'Email query parameter is required' });

                // Token থেকে আসা email ও query email মেলা লাগবে (security এর জন্য)
                if (req.decoded.email !== userEmail) {
                    return res.status(403).send({ message: 'Forbidden: Email mismatch' });
                }

                const query = { email: userEmail };
                const options = { sort: { paid_at: -1 } };
                const payments = await joinedCampCollection.find(query, options).toArray();

                res.send(payments);
            } catch (error) {
                console.error('Error fetching payment history:', error);
                res.status(500).send({ message: 'Failed to get payments' });
            }
        });


        app.post('/payments', async(req, res) => {
            try {
                const { campId, email, amount, paymentMethod, transactionId } = req.body;

                if (!campId || !email || !amount || !paymentMethod || !transactionId) {
                    return res.status(400).send({ message: 'Missing required payment fields' });
                }

                // Step 1: Camp info আনো (joined collection or camp collection থেকে)
                const joinedCamp = await joinedCampCollection.findOne({ _id: new ObjectId(campId) });
                if (!joinedCamp) {
                    return res.status(404).send({ message: 'Camp not found' });
                }

                // Step 2: Update camp status
                const updateResult = await joinedCampCollection.updateOne({ _id: new ObjectId(campId) }, {
                    $set: {
                        paymentStatus: 'Paid',
                        confirmationStatus: 'Confirmed'
                    }
                });

                // Step 3: Insert payment record with campName and readable date
                const paymentDoc = {
                    campId,
                    email,
                    amount,
                    paymentMethod,
                    transactionId,
                    campName: joinedCamp.campName || 'Unknown Camp', // ✅ Add camp name
                    date: new Date().toISOString(), // ✅ Add readable date
                    paid_at: new Date(),
                    paid_at_string: new Date().toISOString()
                };

                const paymentResult = await paymentCollection.insertOne(paymentDoc);

                res.status(201).send({
                    message: 'Payment recorded and camp marked as paid',
                    insertedId: paymentResult.insertedId,
                });
            } catch (error) {
                console.error('Payment processing failed:', error);
                res.status(500).send({ message: 'Failed to record payment' });
            }
        });


        // Stripe payment intent create route (BDT থেকে USD cents এ কনভার্ট সহ)
        app.post('/create-payment-intent', async(req, res) => {
            try {
                const { amount } = req.body;

                const amountNumber = Number(amount);
                console.log('Received amount:', amount);
                console.log('Converted amount (number):', amountNumber);

                if (!amount || isNaN(amountNumber)) {
                    return res.status(400).send({ message: 'Invalid amount' });
                }

                // BDT to USD cents conversion (1 USD = 110 BDT)
                const amountInCents = Math.round((amountNumber * 110) * 100);

                const paymentIntent = await stripe.paymentIntents.create({
                    amount: amountInCents,
                    currency: 'usd',
                    payment_method_types: ['card'],
                });

                res.json({ clientSecret: paymentIntent.client_secret });
            } catch (error) {
                console.error('Error creating payment intent:', error);
                res.status(500).send({ message: 'Failed to create payment intent' });
            }
        });


        app.get('/payments/:email', async(req, res) => {
            const email = req.params.email;
            const payments = await paymentCollection.find({ email }).toArray();
            res.send(payments);
        });




        ////////////💞💞💞💞💞💞paymente api💞💞💞💞💞💞💞💞/////////////////////



        /////////  ////////////💞💞💞💞💞💞feadback💞💞💞💞💞💞💞💞/////////////////////
        // ধরছি mongodb client already connected and `db` নামে db instance আছে



        // ➕ ফিডব্যাক POST রাউট (Feedback Save করার জন্য)
        app.post('/feedbacks', verifyToken, async(req, res) => {
            try {
                const { campId, participantEmail, participantName, rating, comment, date } = req.body;

                // ডাটা ভ্যালিডেশন
                if (!campId || !participantEmail || !participantName || !rating || !comment) {
                    return res.status(400).send({ message: 'Missing required fields' });
                }

                // যাচাই করো participantEmail এবং token থেকে আসা email একই কিনা (সিকিউরিটির জন্য)
                if (participantEmail !== req.decoded.email) {
                    return res.status(403).send({ message: 'Unauthorized: Email mismatch' });
                }

                // ডাটাবেজে ইনসার্ট করার জন্য ফিডব্যাক অবজেক্ট
                const feedback = {
                    campId,
                    participantEmail,
                    participantName,
                    rating: Number(rating),
                    comment,
                    date: new Date(date),
                    createdAt: new Date()
                };

                const result = await feedbackCollection.insertOne(feedback);

                res.status(201).send({ message: 'Feedback saved successfully', insertedId: result.insertedId });
            } catch (error) {
                console.error('Error saving feedback:', error);
                res.status(500).send({ message: 'Failed to save feedback' });
            }
        });


        // 🔄 Organizer এর জন্য GET রাউট: campId অনুযায়ী feedback fetch করা

        // পূর্বের মতো verifyToken থাকবে, কিন্তু role চেক করা হবে না
        // backend এ একটা নতুন রুট যোগ করো (development/test এর জন্য)

        app.get('/feedbacks', async(req, res) => {
            try {
                const feedbacks = await feedbackCollection.find({}).toArray();
                res.send(feedbacks);
            } catch (error) {
                res.status(500).send({ message: 'Failed to fetch feedbacks' });
            }
        });




        /////////  ////////////💞💞💞💞💞💞feadback💞💞💞💞💞💞💞💞/////////////////////

        // Server root
        app.get('/', (req, res) => {
            res.send('MedCamp server is running...');
        });

        // Server listen
        app.listen(port, () => {
            console.log(`Server running on port ${port }`);
        });

    } catch (error) {
        console.error('Error connecting to database:', error);
    }
}

run().catch(console.dir);
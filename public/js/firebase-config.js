const firebaseConfig = {
  apiKey: "AIzaSyBdPgL5zGqQNjiKrFxwe_eUncKCEy8L6_M",
  authDomain: "codefix-ee0b9.firebaseapp.com",
  projectId: "codefix-ee0b9",
  storageBucket: "codefix-ee0b9.firebasestorage.app",
  messagingSenderId: "266188094691",
  appId: "1:266188094691:web:226e15a99a73b9407319d6",
  measurementId: "G-2F5SH9JTVM"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();
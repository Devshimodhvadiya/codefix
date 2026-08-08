// Handles Auth Listeners, Route Protection, Login, Signup, Logout
let currentUser = null;

auth.onAuthStateChanged(async (user) => {
  const currentPath = window.location.pathname;
  if (!user) {
    if (currentPath !== '/login' && currentPath !== '/login.html') {
      window.location.href = '/login';
    }
  } else {
    currentUser = user;
    const userNameElement = document.getElementById('user-display-name');
    if (userNameElement) {
      userNameElement.textContent = user.displayName || user.email;
    }
    if (currentPath === '/login' || currentPath === '/login.html') {
      window.location.href = '/dashboard';
    }
  }
});

async function handleSignup(email, password, displayName) {
  try {
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    await userCredential.user.updateProfile({ displayName });
    
    // Create User record in Firestore
    await db.collection('users').doc(userCredential.user.uid).set({
      uid: userCredential.user.uid,
      displayName,
      email,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    showToast('Account created successfully!', 'success');
    window.location.href = '/dashboard';
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function handleLogin(email, password) {
  try {
    await auth.signInWithEmailAndPassword(email, password);
    showToast('Logged in successfully!', 'success');
    window.location.href = '/dashboard';
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function handleLogout() {
  auth.signOut().then(() => {
    window.location.href = '/login';
  });
}
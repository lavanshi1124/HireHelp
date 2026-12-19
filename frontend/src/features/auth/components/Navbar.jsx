
import React from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import "./navbar.scss";

const Navbar = () => {
    const { user, handleLogout, loading } = useAuth();
    const navigate = useNavigate();

    const onLogout = async () => {
        try {
            await handleLogout();
            navigate("/login");
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };

    return (
        <nav className="navbar">
            <Link to="/" className="navbar-logo">
                Hire<span>Help.</span>
            </Link>

            <div className="navbar-links">
                {user ? (
                    <>
                        <NavLink to="/" end>
                            Dashboard
                        </NavLink>

                        <NavLink to="/reports">
                            My Reports
                        </NavLink>

                        <span className="navbar-user">
                            Hi, {user.username}
                        </span>

                        <button
                            className="logout-btn"
                            onClick={onLogout}
                            disabled={loading}
                        >
                            {loading ? "Logging out..." : "Logout"}
                        </button>
                    </>
                ) : (
                    <>
                        <NavLink to="/login">Login</NavLink>
                        <Link to="/register" className="register-btn">
                            Register
                        </Link>
                    </>
                )}
            </div>
        </nav>
    );
};

export default Navbar;